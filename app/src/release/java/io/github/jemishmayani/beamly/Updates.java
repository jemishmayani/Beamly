package io.github.jemishmayani.beamly;

/** Google Play updates this version, so it never goes online. */
final class Updates {
    static final boolean ON = false;
    static final String PAGES = "";

    private Updates() {
    }

    static byte[] latest() {
        return new byte[0];
    }
}
