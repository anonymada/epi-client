package epi.client;

import android.app.Activity;
import android.content.ClipData;
import android.content.Intent;
import android.net.Uri;
import android.util.Base64;

import androidx.activity.result.ActivityResult;
import androidx.core.content.FileProvider;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;

@CapacitorPlugin(name = "ReceiptImage")
public class ReceiptImagePlugin extends Plugin {
    private static final String PNG = "image/png";

    @PluginMethod
    public void save(PluginCall call) {
        String name = call.getString("name");
        if (!validName(name) || call.getString("data") == null) {
            call.reject("Invalid receipt image");
            return;
        }

        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType(PNG);
        intent.putExtra(Intent.EXTRA_TITLE, name);
        try {
            startActivityForResult(call, intent, "saveResult");
        } catch (RuntimeException error) {
            call.reject("Could not open the save dialog", error);
        }
    }

    @ActivityCallback
    private void saveResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() == Activity.RESULT_CANCELED) {
            call.resolve();
            return;
        }

        Intent resultData = result.getData();
        Uri destination = resultData == null ? null : resultData.getData();
        if (result.getResultCode() != Activity.RESULT_OK || destination == null) {
            call.reject("No destination for receipt image");
            return;
        }

        try (OutputStream output = getContext().getContentResolver().openOutputStream(destination)) {
            if (output == null) throw new IOException("Could not open the destination");
            writeImage(call, output);
        } catch (IOException | RuntimeException error) {
            call.reject("Could not save the receipt image", error);
            return;
        }
        call.resolve();
    }

    @PluginMethod
    public void share(PluginCall call) {
        String name = call.getString("name");
        if (!validName(name) || call.getString("data") == null) {
            call.reject("Invalid receipt image");
            return;
        }

        try {
            File cache = new File(getContext().getCacheDir(), "receipt-images");
            if (!cache.isDirectory() && !cache.mkdirs()) throw new IOException("Could not create receipt cache");
            File[] cachedImages = cache.listFiles();
            if (cachedImages != null) {
                long cutoff = System.currentTimeMillis() - 24L * 60 * 60 * 1000;
                for (File cached : cachedImages) {
                    if (cached.lastModified() < cutoff) cached.delete();
                }
            }

            File image = File.createTempFile(name.substring(0, name.length() - 4) + "-", ".png", cache);
            try (OutputStream output = new FileOutputStream(image)) {
                writeImage(call, output);
            }

            Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", image);
            Intent send = new Intent(Intent.ACTION_SEND);
            send.setType(PNG);
            send.putExtra(Intent.EXTRA_STREAM, uri);
            send.setClipData(ClipData.newRawUri(name, uri));
            send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            getActivity().startActivity(Intent.createChooser(send, null));
            call.resolve();
        } catch (IOException | RuntimeException error) {
            call.reject("Could not share the receipt image", error);
        }
    }

    private boolean validName(String name) {
        return name != null && name.matches("facture-[A-Za-z0-9_-]{0,80}\\.png");
    }

    private void writeImage(PluginCall call, OutputStream output) throws IOException {
        String data = call.getString("data");
        if (data == null) throw new IOException("Missing image data");
        output.write(Base64.decode(data, Base64.DEFAULT));
    }
}
