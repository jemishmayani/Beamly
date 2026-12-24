package io.github.jemishmayani.beamly;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/** Asks GitHub for the newest release. Sends nothing about the person, the phone or their photos. */
final class Updates {
    static final boolean ON = true;
    static final String PAGES = "https://github.com/jemishmayani/Beamly/releases/";
    private static final String LATEST = "https://api.github.com/repos/jemishmayani/Beamly/releases/latest";
    private static final int LIMIT = 1 << 20;

    private Updates() {
    }

    /** GitHub's answer as it is, or nothing if it can't be reached. Never call this on the main thread. */
    static byte[] latest() {
        HttpURLConnection c = null;
        try {
            c = (HttpURLConnection) new URL(LATEST).openConnection();
            c.setConnectTimeout(10000);
            c.setReadTimeout(10000);
            c.setRequestProperty("Accept", "application/vnd.github+json");
            c.setRequestProperty("User-Agent", "Beamly");
            if (c.getResponseCode() != 200) return new byte[0];
            ByteArrayOutputStream all = new ByteArrayOutputStream();
            try (InputStream in = c.getInputStream()) {
                byte[] part = new byte[8192];
                for (int n; (n = in.read(part)) > 0; ) {
                    all.write(part, 0, n);
                    if (all.size() > LIMIT) return new byte[0];
                }
            }
            return all.toByteArray();
        } catch (IOException | RuntimeException e) {
            return new byte[0];
        } finally {
            if (c != null) c.disconnect();
        }
    }
}
