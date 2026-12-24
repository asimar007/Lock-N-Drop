import { afterEach, expect, mock, test } from "bun:test";

type Listener = (arg?: unknown) => void;

class Emitter {
  private listeners = new Map<string, Listener[]>();
  on(event: string, listener: Listener) {
    this.listeners.set(event, [...(this.listeners.get(event) ?? []), listener]);
  }
  emit(event: string, arg?: unknown) {
    this.listeners.get(event)?.forEach((listener) => listener(arg));
  }
}

/** In-memory stand-in for a PeerJS DataConnection: ordered, asynchronous delivery. */
class FakeConnection extends Emitter {
  open = false;
  other!: FakeConnection;
  constructor(public peer: string) {
    super();
  }
  send(data: string | Uint8Array) {
    const payload = typeof data === "string" ? data : data.slice().buffer;
    setTimeout(() => this.other.open && this.other.emit("data", payload));
  }
  close(options?: { flush?: boolean }) {
    if (options?.flush) {
      setTimeout(() => this.other.close());
      return;
    }
    if (!this.open) return;
    this.open = false;
    this.emit("close");
    setTimeout(() => this.other.close());
  }
}

const network = new Map<string, FakePeer>();
let nextId = 0;

class FakePeer extends Emitter {
  disconnected = false;
  connections: FakeConnection[] = [];
  id: string;
  constructor(id?: unknown) {
    super();
    this.id = typeof id === "string" ? id : `receiver-${nextId++}`;
    network.set(this.id, this);
    setTimeout(() => this.emit("open", this.id));
  }
  connect(targetId: string) {
    const local = new FakeConnection(targetId);
    const target = network.get(targetId);
    if (!target) {
      setTimeout(() => this.emit("error", { type: "peer-unavailable" }));
      return local;
    }
    const remote = new FakeConnection(this.id);
    local.other = remote;
    remote.other = local;
    this.connections.push(local);
    setTimeout(() => {
      target.emit("connection", remote);
      setTimeout(() => {
        local.open = remote.open = true;
        remote.emit("open");
        local.emit("open");
      });
    });
    return local;
  }
  reconnect() {}
  destroy() {
    network.delete(this.id);
    this.connections.forEach((connection) => connection.close());
  }
}

mock.module("peerjs", () => ({ default: FakePeer, Peer: FakePeer }));
const { FileTransferService } = await import(
  "../src/services/FileTransferService"
);

type Service = InstanceType<typeof FileTransferService>;
type Handlers = NonNullable<
  ConstructorParameters<typeof FileTransferService>[0]
>;

const services: Service[] = [];
function createService(handlers: Handlers = {}) {
  const service = new FileTransferService(handlers);
  services.push(service);
  return service;
}

function createReceiver(handlers: Handlers = {}) {
  const files: { fileId: string; name: string; data: Blob }[] = [];
  const service = createService({
    onFileReceived: (file) => files.push(file),
    ...handlers,
  });
  return { service, files };
}

async function until(condition: () => boolean, timeout = 4000) {
  const start = Date.now();
  while (!condition()) {
    if (Date.now() - start > timeout) throw new Error("Timed out");
    await Bun.sleep(5);
  }
}

function randomFile(size: number, name = "photo.jpg") {
  const bytes = new Uint8Array(size);
  for (let i = 0; i < size; i += 65536) {
    crypto.getRandomValues(bytes.subarray(i, Math.min(i + 65536, size)));
  }
  return new File([bytes], name);
}

async function expectSameBytes(received: Blob, sent: File) {
  const [a, b] = await Promise.all([received.arrayBuffer(), sent.arrayBuffer()]);
  expect(Buffer.from(a).equals(Buffer.from(b))).toBe(true);
}

afterEach(async () => {
  await Promise.all(services.splice(0).map((service) => service.close()));
  network.clear();
});

test("delivers every file intact, including empty and same-name files", async () => {
  const sender = createService();
  const { service, files } = createReceiver();
  const sent = [randomFile(1_500_000), randomFile(0), randomFile(65_536)];

  expect(await service.joinSession(await sender.createSession())).toBe(true);
  for (const file of sent) await sender.sendFile(file);
  await until(() => files.length === 3);

  for (const [i, file] of sent.entries()) {
    await expectSameBytes(files[i].data, file);
  }
  expect(new Set(files.map((file) => file.fileId)).size).toBe(3);
});

test("resumes after the connection drops and clears the reconnecting state", async () => {
  const states: string[] = [];
  const sender = createService({
    onConnectionStateChange: (state) => states.push(state),
  });
  let progress = 0;
  const { service, files } = createReceiver({
    onProgress: (_, value) => (progress = value),
  });
  const file = randomFile(5_000_000);

  await service.joinSession(await sender.createSession());
  const sending = sender.sendFile(file);
  await until(() => progress > 0.2);
  [...network.values()].flatMap((peer) => peer.connections)[0].close();
  await sending;
  await until(() => files.length === 1);

  await expectSameBytes(files[0].data, file);
  expect(states.lastIndexOf("transferring")).toBeGreaterThan(
    states.lastIndexOf("reconnecting"),
  );
});

test("refuses a second receiver without disturbing the first", async () => {
  const sender = createService();
  const first = createReceiver();
  const reasons: unknown[] = [];
  const second = createReceiver({
    onSessionCancelled: (reason) => reasons.push(reason),
  });
  const file = randomFile(5_000_000);
  const code = await sender.createSession();

  await first.service.joinSession(code);
  const sending = sender.sendFile(file);
  await second.service.joinSession(code);
  await sending;
  await until(() => first.files.length === 1 && reasons.length === 1);

  await expectSameBytes(first.files[0].data, file);
  expect(second.files).toHaveLength(0);
  expect(reasons).toEqual(["busy"]);
});

test("keeps refusing other receivers while the first one is disconnected", async () => {
  const sender = createService();
  let progress = 0;
  const first = createReceiver({
    onProgress: (_, value) => (progress = value),
  });
  const reasons: unknown[] = [];
  const second = createReceiver({
    onSessionCancelled: (reason) => reasons.push(reason),
  });
  const file = randomFile(5_000_000);
  const code = await sender.createSession();

  await first.service.joinSession(code);
  const sending = sender.sendFile(file);
  await until(() => progress > 0.2);
  [...network.values()].flatMap((peer) => peer.connections)[0].close();
  await second.service.joinSession(code);
  await sending;
  await until(() => first.files.length === 1);

  await expectSameBytes(first.files[0].data, file);
  expect(reasons).toEqual(["busy"]);
});

test("rejects a code that no sender is using", async () => {
  const { service } = createReceiver();
  expect(await service.joinSession("ZZZZ")).toBe(false);
});

test("reports a file that cannot be saved instead of completing it", async () => {
  const sender = createService();
  const failed: string[] = [];
  const states: string[] = [];
  const { service } = createReceiver({
    onFileReceived: () => {
      throw new Error("out of memory");
    },
    onFileFailed: (name) => failed.push(name),
    onConnectionStateChange: (state) => states.push(state),
  });

  await service.joinSession(await sender.createSession());
  await sender.sendFile(randomFile(100));
  await until(() => failed.length === 1);

  expect(failed).toEqual(["photo.jpg"]);
  expect(states).not.toContain("completed");
});

test("cancelling tells the other side why and silences the canceller", async () => {
  const reasons: unknown[] = [];
  const senderStates: string[] = [];
  const sender = createService({
    onSessionCancelled: (reason) => reasons.push(reason),
    onConnectionStateChange: (state) => senderStates.push(state),
  });
  const receiverStates: string[] = [];
  const { service } = createReceiver({
    onConnectionStateChange: (state) => receiverStates.push(state),
  });

  await service.joinSession(await sender.createSession());
  const before = receiverStates.length;
  await service.cancelSession("save-failed");

  expect(reasons).toEqual(["save-failed"]);
  expect(receiverStates).toHaveLength(before);
});
