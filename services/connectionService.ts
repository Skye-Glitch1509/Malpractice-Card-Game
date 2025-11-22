
import Peer, { DataConnection } from 'peerjs';
import { NetworkMessage } from '../types';

export class ConnectionService {
  private peer: Peer | null = null;
  private conn: DataConnection | null = null;

  constructor() {}

  // Initialize Peer and get ID
  init(onOpen: (id: string) => void): Promise<string> {
    return new Promise((resolve, reject) => {
      // Use standard public PeerJS server
      const peer = new Peer();

      peer.on('open', (id) => {
        this.peer = peer;
        onOpen(id);
        resolve(id);
      });

      peer.on('error', (err) => {
        console.error('PeerJS Error:', err);
        reject(err);
      });
    });
  }

  // HOST: Wait for incoming connection
  listenForConnection(
    onConnection: (conn: DataConnection) => void,
    onData: (data: NetworkMessage) => void,
    onClose: () => void
  ) {
    if (!this.peer) return;

    this.peer.on('connection', (conn) => {
      this.conn = conn;
      onConnection(conn);

      conn.on('data', (data: any) => {
        onData(data as NetworkMessage);
      });

      conn.on('close', () => {
        onClose();
        this.conn = null;
      });

      conn.on('error', (err) => {
        console.error('Conn Error:', err);
        onClose();
      });
    });
  }

  // CLIENT: Connect to a Host ID
  connect(
    hostId: string, 
    onOpen: () => void,
    onData: (data: NetworkMessage) => void,
    onClose: () => void
  ) {
    if (!this.peer) return;

    const conn = this.peer.connect(hostId);
    this.conn = conn;

    conn.on('open', () => {
      onOpen();
    });

    conn.on('data', (data: any) => {
      onData(data as NetworkMessage);
    });

    conn.on('close', () => {
      onClose();
      this.conn = null;
    });
    
    conn.on('error', (err) => {
      console.error('Conn Error:', err);
      onClose();
    });
  }

  send(msg: NetworkMessage) {
    if (this.conn && this.conn.open) {
      this.conn.send(msg);
    } else {
      console.warn('Cannot send, connection not open');
    }
  }

  destroy() {
    if (this.conn) this.conn.close();
    if (this.peer) this.peer.destroy();
    this.peer = null;
    this.conn = null;
  }
}

export const connectionService = new ConnectionService();
