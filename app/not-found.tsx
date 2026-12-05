import ErrorState from "@/components/ui/ErrorState";

export default function NotFound() {
  return (
    <ErrorState
      variant="not-found"
      code="404"
      title="Page not found"
      description="The page you’re looking for doesn’t exist, or the record was removed."
    />
  );
}
