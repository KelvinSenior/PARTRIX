package app.partrix.mobile;

import android.app.DownloadManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.webkit.CookieManager;
import android.webkit.URLUtil;
import android.widget.Toast;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

public class MainActivity extends BridgeActivity {

    private static final Pattern FILENAME_STAR = Pattern.compile("filename\\*\\s*=\\s*(?:UTF-8|utf-8)''([^;]+)");
    private static final Pattern FILENAME = Pattern.compile("filename\\s*=\\s*\"?([^\";]+)\"?");

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);

        // A WebView ignores downloads by default. Invoices (PDF) and exports (CSV) are
        // handed to Android's download manager, signed in with the WebView's cookies.
        getBridge()
            .getWebView()
            .setDownloadListener((url, userAgent, contentDisposition, mimeType, contentLength) ->
                startDownload(url, userAgent, contentDisposition, mimeType)
            );
    }

    @Override
    public void onPause() {
        super.onPause();
        // WebView writes cookies to disk only now and then. Save the sign-in cookie when the app
        // goes to the background, so Android closing the app doesn't sign the person out.
        CookieManager.getInstance().flush();
    }

    private void startDownload(String url, String userAgent, String contentDisposition, String mimeType) {
        Uri uri = Uri.parse(url);
        String scheme = uri.getScheme() == null ? "" : uri.getScheme().toLowerCase(Locale.ROOT);
        if (!scheme.equals("https") && !scheme.equals("http")) {
            Toast.makeText(this, "This file can't be downloaded in the app.", Toast.LENGTH_LONG).show();
            return;
        }

        String cleanMime = mimeType == null ? null : mimeType.split(";")[0].trim();
        String fileName = fileNameFor(url, contentDisposition, cleanMime);

        try {
            DownloadManager.Request request = new DownloadManager.Request(uri);
            String cookies = CookieManager.getInstance().getCookie(url);
            if (cookies != null) request.addRequestHeader("Cookie", cookies);
            if (userAgent != null) request.addRequestHeader("User-Agent", userAgent);
            if (cleanMime != null && !cleanMime.isEmpty()) request.setMimeType(cleanMime);
            request.setTitle(fileName);
            request.setDescription("Partrix");
            request.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                // Shared Downloads folder: no storage permission needed on Android 10+.
                request.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, fileName);
            } else {
                // Older Android needs a storage permission for Downloads; use the app's own folder instead.
                request.setDestinationInExternalFilesDir(this, Environment.DIRECTORY_DOWNLOADS, fileName);
            }

            DownloadManager manager = getSystemService(DownloadManager.class);
            manager.enqueue(request);
            Toast.makeText(this, "Downloading " + fileName, Toast.LENGTH_SHORT).show();
        } catch (Exception error) {
            Toast.makeText(this, "Couldn't start the download. Please try again.", Toast.LENGTH_LONG).show();
        }
    }

    /** Uses the server's file name when it gives one; URLUtil's guess often ends in .bin. */
    private static String fileNameFor(String url, String contentDisposition, String mimeType) {
        if (contentDisposition != null) {
            Matcher star = FILENAME_STAR.matcher(contentDisposition);
            if (star.find()) return safe(Uri.decode(star.group(1)));
            Matcher plain = FILENAME.matcher(contentDisposition);
            if (plain.find()) return safe(plain.group(1));
        }
        return safe(URLUtil.guessFileName(url, contentDisposition, mimeType));
    }

    private static String safe(String name) {
        String cleaned = name == null ? "" : name.replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]", "_").trim();
        return cleaned.isEmpty() ? "partrix-download" : cleaned;
    }
}
