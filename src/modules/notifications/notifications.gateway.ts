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

// Map: socketId -> { type: 'student' | 'admin', id: string }
const socketToUser = new Map<string, { type: 'student' | 'admin'; id: string }>();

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
    socketToUser.delete(client.id);
    console.log(`[WS] Client disconnected: ${client.id}`);
  }

  // Client registers after connecting — supports student, admin, teacher, staff
  @SubscribeMessage('register')
  handleRegister(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { studentId?: string; adminId?: string; userId?: string; schoolId?: string; role?: string },
  ) {
    // Leave any previous rooms
    const prev = socketToUser.get(client.id);
    if (prev) {
      client.leave(`${prev.type}:${prev.id}`);
    }

    if (data.adminId) {
      socketToUser.set(client.id, { type: 'admin', id: data.adminId });
      client.join(`admin:${data.adminId}`);
      // Also join school room for broadcast logout
      if (data.schoolId) client.join(`school:${data.schoolId}`);
      console.log(`[WS] Admin ${data.adminId} registered on socket ${client.id}`);
    } else if (data.studentId) {
      socketToUser.set(client.id, { type: 'student', id: data.studentId });
      client.join(`student:${data.studentId}`);
      if (data.schoolId) client.join(`school:${data.schoolId}`);
      console.log(`[WS] Student ${data.studentId} registered on socket ${client.id}`);
    } else if (data.userId && data.schoolId) {
      // Generic: teacher / staff / any role
      const type = (data.role?.toLowerCase() ?? 'user') as any;
      socketToUser.set(client.id, { type, id: data.userId });
      client.join(`user:${data.userId}`);
      client.join(`school:${data.schoolId}`);
      console.log(`[WS] ${data.role ?? 'User'} ${data.userId} registered on socket ${client.id}`);
    }
  }

  // Send notification to a specific student (all their tabs/devices)
  sendToStudent(studentId: string, event: string, data: any) {
    this.server.to(`student:${studentId}`).emit(event, data);
  }

  // Send notification to a specific admin (all their tabs/devices)
  sendToAdmin(adminId: string, event: string, data: any) {
    this.server.to(`admin:${adminId}`).emit(event, data);
  }

  // Force-logout ALL users of a school (deactivation)
  sendToSchool(schoolId: string, event: string, data: any) {
    this.server.to(`school:${schoolId}`).emit(event, data);
  }

  // Send notification to all connected clients
  broadcast(event: string, data: any) {
    this.server.emit(event, data);
  }
}
