import { cache } from "react";
import { prisma } from "@/lib/prisma";
import { decodeImageDataUrl } from "@/lib/imageProcessing";
import { storeImage } from "@/services/images";
import { defaultSettings, settingsSchema } from "@/lib/settingsValidation";
import { requirePermission } from "@/lib/permissions";
import { logActivity } from "@/services/audit";
import { createNotification } from "@/services/notification";
import type { SettingsDTO, SettingsPayload } from "@/types/settings";

function mergeSettings(raw: unknown): SettingsDTO {
  if (!raw || typeof raw !== "object") {
    return JSON.parse(JSON.stringify(defaultSettings)) as SettingsDTO;
  }

  const safeRaw = raw as Partial<SettingsDTO>;

  return {
    business: {
      ...defaultSettings.business,
      ...safeRaw.business,
    },
    rental: {
      ...defaultSettings.rental,
      ...safeRaw.rental,
    },
    deposit: {
      ...defaultSettings.deposit,
      ...safeRaw.deposit,
    },
    invoice: {
      ...defaultSettings.invoice,
      ...safeRaw.invoice,
    },
    payment: {
      ...defaultSettings.payment,
      ...safeRaw.payment,
    },
    notifications: {
      ...defaultSettings.notifications,
      ...safeRaw.notifications,
    },
    appearance: {
      ...defaultSettings.appearance,
      ...safeRaw.appearance,
    },
    localization: {
      currency: {
        ...defaultSettings.localization.currency,
        ...safeRaw.localization?.currency,
      },
      timeZone: safeRaw.localization?.timeZone ?? defaultSettings.localization.timeZone,
      dateFormat: safeRaw.localization?.dateFormat ?? defaultSettings.localization.dateFormat,
    },
  };
}

type StoredSettingsRecord = { name: string; slug: string; settings: unknown };

/**
 * One-time migration: legacy logos were stored as base64 inside the settings
 * JSON, which made every settings read carry megabytes. Move them to a
 * StoredImage and keep only its id. Failures leave the legacy value in place.
 */
async function migrateLegacyLogo(organizationId: string, record: StoredSettingsRecord): Promise<StoredSettingsRecord> {
  const raw = (record.settings ?? {}) as Record<string, unknown>;
  const business = (raw.business ?? {}) as Record<string, unknown>;
  const legacy = typeof business.logoData === "string" && business.logoData
    ? business.logoData
    : typeof business.logoUrl === "string" && business.logoUrl.startsWith("data:image/") ? business.logoUrl : null;
  const bytes = decodeImageDataUrl(legacy);
  if (!bytes || business.logoImageId) return record;

  try {
    const stored = await storeImage(organizationId, "LOGO", bytes);
    const settings = { ...raw, business: { ...business, logoImageId: stored.id, logoData: "", logoUrl: "" } };
    await prisma.organization.update({ where: { id: organizationId }, data: { settings: settings as never } });
    return { ...record, settings };
  } catch (error) {
    console.error("[settings] Legacy logo migration failed", error);
    return record;
  }
}

function toSettingsDTO(organization: StoredSettingsRecord | null): SettingsDTO {
  const settings = mergeSettings(organization?.settings ?? null);
  const { logoData, ...business } = settings.business;
  return {
    ...settings,
    business: {
      ...business,
      // Legacy logo data is kept only while it has not been migrated, so the logo still shows.
      ...(business.logoImageId || !logoData ? {} : { logoData }),
      name: organization?.name ?? settings.business.name,
      slug: organization?.slug ?? settings.business.slug,
    },
  };
}

/** Reads and normalises a workspace's settings once per request. */
const loadOrganizationSettings = cache(async (organizationId: string): Promise<SettingsDTO> => {
  const organization = await prisma.organization.findUnique({
    where: { id: organizationId },
    select: { name: true, slug: true, settings: true },
  });
  return toSettingsDTO(organization ? await migrateLegacyLogo(organizationId, organization) : null);
});

export async function getOrganizationSettings(): Promise<SettingsDTO> {
  const user = await requirePermission("settings:read");
  return loadOrganizationSettings(user.organizationId!);
}

export async function updateOrganizationSettings(payload: SettingsPayload): Promise<SettingsDTO> {
  const parsed = settingsSchema.parse(payload);
  const user = await requirePermission("settings:manage");

  // The logo is managed only through /api/settings/logo; never trust client copies of it.
  const current = await prisma.organization.findUnique({ where: { id: user.organizationId! }, select: { settings: true } });
  const currentBusiness = ((current?.settings as Record<string, unknown> | null)?.business ?? {}) as Record<string, unknown>;
  parsed.business.logoImageId = typeof currentBusiness.logoImageId === "string" ? currentBusiness.logoImageId : undefined;
  parsed.business.logoData = typeof currentBusiness.logoData === "string" ? currentBusiness.logoData : undefined;
  if (parsed.business.logoUrl?.startsWith("data:")) parsed.business.logoUrl = undefined;

  const updatedOrganization = await prisma.organization.update({
    where: { id: user.organizationId! },
    data: {
      name: parsed.business.name,
      slug: parsed.business.slug,
      settings: parsed as any,
    },
    select: { name: true, slug: true, settings: true },
  });

  await logActivity({
    organizationId: user.organizationId!,
    userId: user.id,
    action: "Update workspace settings",
    entity: "Organization",
    entityId: user.organizationId!,
    details: { updatedFields: Object.keys(parsed) },
    level: "INFO",
  });

  await createNotification({
    organizationId: user.organizationId!,
    userId: user.id,
    type: "SYSTEM",
    priority: "INFO",
    title: "Settings updated",
    message: "Workspace settings were updated.",
    href: "/settings",
    entity: "Organization",
    entityId: user.organizationId!,
    metadata: { updatedFields: Object.keys(parsed) },
  });

  return toSettingsDTO(updatedOrganization);
}
