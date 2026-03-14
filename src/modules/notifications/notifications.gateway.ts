import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
  ConnectedSocket,
  MessageBody,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';

// Map: studentId -> Set of socketIds (one student can have multiple tabs)
const studentSockets = new Map<string, Set<string>>();
// Map: socketId -> studentId
const socketToStudent = new Map<string, string>();

@WebSocketGateway({
  cors: {
    origin: process.env.FRONTEND_URL?.split(',').map((o) => o.trim()) || '*',
    credentials: true,
  },
  namespace: '/',
})
export class NotificationsGateway
  implements OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server: Server;

  handleConnection(client: Socket) {
    console.log(`[WS] Client connected: ${client.id}`);
  }

  handleDisconnect(client: Socket) {
    const studentId = socketToStudent.get(client.id);
    if (studentId) {
      const sockets = studentSockets.get(studentId);
      if (sockets) {
        sockets.delete(client.id);
        if (sockets.size === 0) studentSockets.delete(studentId);
      }
      socketToStudent.delete(client.id);
    }
    console.log(`[WS] Client disconnected: ${client.id}`);
  }

  // Client registers their studentId after connecting
  @SubscribeMessage('register')
  handleRegister(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { studentId: string },
  ) {
    const { studentId } = data;
    if (!studentId) return;

    // Remove old mapping if exists
    const oldStudentId = socketToStudent.get(client.id);
    if (oldStudentId) {
      studentSockets.get(oldStudentId)?.delete(client.id);
    }

    // Register new mapping
    socketToStudent.set(client.id, studentId);
    if (!studentSockets.has(studentId)) {
      studentSockets.set(studentId, new Set());
    }
    studentSockets.get(studentId)!.add(client.id);

    client.join(`student:${studentId}`);
    console.log(`[WS] Student ${studentId} registered on socket ${client.id}`);
  }

  // Send notification to a specific student (all their tabs/devices)
  sendToStudent(studentId: string, event: string, data: any) {
    this.server.to(`student:${studentId}`).emit(event, data);
  }

  // Send notification to all connected clients
  broadcast(event: string, data: any) {
    this.server.emit(event, data);
  }

  getConnectedStudents(): string[] {
    return Array.from(studentSockets.keys());
  }
}
