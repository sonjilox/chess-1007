package com.gambitmiami.game;

import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Locale;
import java.util.concurrent.atomic.AtomicReference;

/** One opponent on the local network, with bounded frames and a pairing code. */
final class LanSession {
    static final int PORT = 41007;
    static final int MAX_FRAME = 24576;
    private static final String PROTOCOL = "CHESS1007-LAN-2";
    private final AtomicReference<String> incoming = new AtomicReference<>();
    private final AtomicReference<String> outgoing = new AtomicReference<>();
    private volatile String state = "waiting";
    private volatile boolean closed;
    private volatile Socket socket;
    private volatile ServerSocket server;
    private final String code;

    private LanSession(String code) { this.code = code; }

    static LanSession host(int port) {
        LanSession session = new LanSession(String.format(Locale.ROOT, "%06d", new SecureRandom().nextInt(1000000)));
        session.thread("host", () -> session.accept(port));
        return session;
    }

    static LanSession join(String address, String code, int port) {
        LanSession session = new LanSession(code);
        session.thread("join", () -> session.connect(address, port));
        return session;
    }

    String code() { return code; }
    String state() { return state; }
    String receive() { return incoming.getAndSet(null); }

    void send(String value) {
        if ("connected".equals(state) && value != null && !value.isEmpty()
                && value.getBytes(StandardCharsets.UTF_8).length <= MAX_FRAME) {
            outgoing.set(value);
        }
    }

    void close() {
        closed = true;
        state = "closed";
        closeSocket(socket);
        closeSocket(server);
    }

    static boolean isLocal(InetAddress address) {
        return address instanceof Inet4Address &&
                (address.isSiteLocalAddress() || address.isLinkLocalAddress() || address.isLoopbackAddress());
    }

    static String addresses() {
        ArrayList<String> list = new ArrayList<>();
        try {
            for (NetworkInterface net : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                if (!net.isUp()) continue;
                for (InetAddress ip : Collections.list(net.getInetAddresses())) {
                    if (isLocal(ip) && !ip.isLoopbackAddress()) list.add(ip.getHostAddress());
                }
            }
        } catch (IOException ignored) { }
        StringBuilder addresses = new StringBuilder();
        for (String address : list) {
            if (addresses.length() > 0) addresses.append(" · ");
            addresses.append(address);
        }
        return addresses.toString();
    }

    private void accept(int port) {
        try (ServerSocket listener = new ServerSocket()) {
            listener.setReuseAddress(true);
            listener.bind(new InetSocketAddress(port), 2);
            server = listener;
            if (closed) return;
            for (int rejected = 0; !closed && rejected < 8; rejected++) {
                Socket candidate = listener.accept();
                socket = candidate;
                if (closed) { closeSocket(candidate); return; }
                boolean accepted = false;
                try {
                    if (isLocal(candidate.getInetAddress())) {
                        candidate.setSoTimeout(3000);
                        DataInputStream input = new DataInputStream(candidate.getInputStream());
                        DataOutputStream output = new DataOutputStream(candidate.getOutputStream());
                        if ((PROTOCOL + ":" + code).equals(readFrame(input))) {
                            sendFrame(output, "OK");
                            accepted = true;
                            serve(candidate, input, output);
                            return;
                        }
                        sendFrame(output, "DENIED");
                    }
                } catch (IOException ignored) {
                    // Invalid or interrupted handshake. Leave the room open for another attempt.
                } finally {
                    closeSocket(candidate);
                }
                if (accepted) return;
            }
            fail("pairing-error");
        } catch (IOException e) {
            fail("host-error");
        }
    }

    private void connect(String address, int port) {
        if (address == null || !address.matches("[0-9]{1,3}(\\.[0-9]{1,3}){3}") ||
                code == null || !code.matches("[0-9]{6}")) {
            fail("address-error");
            return;
        }
        try (Socket peer = new Socket()) {
            socket = peer;
            if (closed) return;
            InetAddress ip = InetAddress.getByName(address);
            if (!isLocal(ip)) { fail("address-error"); return; }
            peer.connect(new InetSocketAddress(ip, port), 5000);
            peer.setSoTimeout(5000);
            DataInputStream input = new DataInputStream(peer.getInputStream());
            DataOutputStream output = new DataOutputStream(peer.getOutputStream());
            sendFrame(output, PROTOCOL + ":" + code);
            if (!"OK".equals(readFrame(input))) { fail("code-error"); return; }
            serve(peer, input, output);
        } catch (IOException e) {
            fail("connection-error");
        }
    }

    private void serve(Socket peer, DataInputStream input, DataOutputStream output) throws IOException {
        if (closed) return;
        peer.setTcpNoDelay(true);
        peer.setSoTimeout(20000);
        state = "connected";
        thread("send", () -> {
            try {
                while (!closed && "connected".equals(state)) {
                    String payload = outgoing.getAndSet(null);
                    if (payload != null) sendFrame(output, payload);
                    Thread.sleep(16);
                }
            } catch (IOException ex) {
                closeSocket(peer);
            } catch (InterruptedException ex) {
                Thread.currentThread().interrupt();
                closeSocket(peer);
            }
        });
        try {
            while (!closed) incoming.set(readFrame(input));
        } catch (IOException e) {
            fail("disconnected");
        }
    }

    private void fail(String status) {
        if (!closed) state = status;
    }

    private static void sendFrame(DataOutputStream stream, String value) throws IOException {
        byte[] data = value.getBytes(StandardCharsets.UTF_8);
        if (data.length == 0 || data.length > MAX_FRAME) throw new IOException("Invalid frame size");
        stream.writeInt(data.length);
        stream.write(data);
        stream.flush();
    }

    private static String readFrame(DataInputStream stream) throws IOException {
        int size = stream.readInt();
        if (size <= 0 || size > MAX_FRAME) throw new IOException("Invalid frame size");
        byte[] buffer = new byte[size];
        stream.readFully(buffer);
        return new String(buffer, StandardCharsets.UTF_8);
    }

    private void thread(String name, Runnable action) {
        Thread worker = new Thread(action, "chess-lan-" + name);
        worker.setDaemon(true);
        worker.start();
    }

    private static void closeSocket(Closeable socket) {
        if (socket != null) try { socket.close(); } catch (IOException ignored) { }
    }
}
