# 🔒 LocknDrop - Secure End-to-End Encrypted File Transfer

![LocknDrop Logo](https://img.shields.io/badge/🔒-LocknDrop-blue?style=for-the-badge&labelColor=1e293b&color=3b82f6)

**Serverless P2P File Transfer • Direct Device-to-Device • No Server Storage**

[![Live Demo](https://img.shields.io/badge/🌐-Live%20Demo-success?style=for-the-badge)](https://www.lockndrop.asimsk.site)
[![Security](https://img.shields.io/badge/🛡️-WebRTC%20Encryption-red?style=for-the-badge)](https://webrtc-security.github.io/)
[![Privacy](https://img.shields.io/badge/🔐-Direct%20P2P-purple?style=for-the-badge)](#security-architecture)

</div>

---

## 🚀 What is LocknDrop?

LocknDrop is a **secure, serverless peer-to-peer file transfer application**. Unlike traditional file sharing services, LocknDrop creates a direct connection between devices using **WebRTC**, meaning your files never touch a server. They stream directly from sender to receiver.

### ✨ Key Features

- 🔐 **Secure WebRTC Encryption** - All data is encrypted in transit using DTLS-SRTP.
- 🚫 **Zero Server Storage** - Files are never uploaded to any server.
- ⚡ **Direct P2P Transfer** - Chunked, windowed delivery straight from sender to receiver, with automatic reconnect and resume if the connection drops mid-transfer.
- 🧬 **Binary Protocol** - Custom raw binary framing for chunk transfer (No Base64 overhead).
- 📱 **Cross-Platform** - Works on any device with a modern web browser.
- 🌙 **Dark Mode** - Dark-themed interface throughout.
- 📊 **Real-time Progress** - Per-file and overall progress with a cancel-transfer confirmation.

---

## 🎯 Quick Start

### 🌐 Try It Now

Visit **[www.lockndrop.asimsk.site](https://www.lockndrop.asimsk.site)** to start transferring files securely!

### 📤 Sending Files

1. Click **"Send Files"**.
2. Select your files (up to 10 at a time).
3. Share the generated 4-character code, QR code, or Magic Link.
4. The transfer starts automatically once the receiver connects.

### 📥 Receiving Files

1. Click **"Receive Files"** (or open the Magic Link).
2. Enter the code.
3. Files are automatically downloaded.

---

## 🏗️ Development Setup

This project uses **Vite** and **React**. It requires **Node.js 18+**.

### Installation

```bash
# Clone the repository
git clone https://github.com/asimar007/Lock-N-Drop.git
cd Lock-N-Drop

# Install dependencies (We recommend Bun or npm)
bun install
# or
npm install

# Start development server
bun dev
# or
npm run dev
```

### Environment Configuration

No `.env` file is required! The project uses public PeerJS signaling (or you can host your own).

---

## 🔒 Security Architecture

### Peer-to-Peer Flow

```mermaid
graph LR
A[💻 Sender] -- Signaling (Handshake Only) --> B[☁️ PeerJS Server]
B -- Signaling (Handshake Only) --> C[📱 Receiver]
A -- 🔒 Encrypted Direct Stream (WebRTC) --> C
```

### Technical Security Details

| Component        | Implementation                       |
| ---------------- | ------------------------------------ |
| **Encryption**   | DTLS-SRTP (WebRTC Standard)          |
| **Protocol**     | Custom Binary Framing (Uint8Array)   |
| **Signaling**    | PeerJS Cloud (Ephemeral IDs only)    |
| **Data Channel** | SCTP over DTLS (Ordered, Reliable)   |
| **File Access**  | Streaming (In-Memory Processing)     |
| **Storage**      | None (Files are strictly RAM-to-RAM) |

### Privacy Guarantees

- ✅ **No Cloud Storage** - We physically cannot see your files.
- ✅ **Direct Transfer** - Data goes straight from Device A to Device B.
- ✅ **Ephemeral Sessions** - Connection closes immediately after transfer.

> **Note:** The receiver currently buffers each file in browser memory before saving it, so practical size is bounded by the device's available RAM rather than by any limit we impose.

---

## 🛠️ Technology Stack

### Frontend & Core

- **React 18** - Modern UI framework with hooks
- **TypeScript** - Type-safe development
- **Vite** - Fast development and building
- **PeerJS** - WebRTC wrapper for simple P2P connections
- **Tailwind CSS** - Utility-first styling with dark mode
- **Lucide React** - Beautiful, consistent icons

### Architecture

- **Zero Backend** - Static site hosting only (Vercel/Netlify)
- **PeerJS Cloud** - Free public signaling server
- **Binary Protocol** - Custom `ArrayBuffer` packet framing for performance

---

## 🤝 Contributing

We welcome contributions! Here's how to get started:

### Development Workflow

1.  **Fork** the repository.
2.  **Create** a feature branch.
3.  **Commit** your changes.
4.  **Push** to the branch.
5.  **Open** a Pull Request.

### Testing

```bash
# Build verification
npm run build
```

---

## 📄 License

This project is licensed under the **MIT License** - see the [LICENSE](LICENSE) file for details.

---

## 🛡️ Security

### Security Features

- 🔐 **WebRTC Encryption** (DTLS-SRTP)
- 🚫 **Zero Server Storage**
- 🌐 **HTTPS enforcement**

---
