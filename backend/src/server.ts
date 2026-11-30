import config from './config/env';
import createApp from './app';
import { notificationService } from './services/notification.service';
import { appointmentService } from './services/appointment.service';
import http from 'http';
import { createSignalingServer } from './signaling';
import { notificationSocketServer } from './notifications-socket';
import { provisionDemoDoctor } from './services/demo-account.service';

/**
 * DoctorDirect — Backend Server Entry Point
 *
 * Bootstraps the Express application and starts the HTTP listener.
 * Database connections (PostgreSQL) will be established here
 * in the Database milestone.
 */
const app = createApp();
if (config.trustProxy) app.set('trust proxy', 1);
const server = http.createServer(app);
const signaling = createSignalingServer();
server.on('upgrade', (req, socket, head) => {
  if (signaling.handleUpgrade(req, socket, head)) return;
  if (notificationSocketServer.handleUpgrade(req, socket, head)) return;
  socket.destroy();
});

server.listen(config.port, () => {
  console.log(
    `[DoctorDirect] Server running on port ${config.port} (${config.nodeEnv})`,
  );
  console.log(`[DoctorDirect] Health: http://localhost:${config.port}/health`);
  // In-app reminders are idempotent at the database level, so restarts and
  // repeated intervals cannot duplicate an appointment reminder.
  notificationService.createUpcomingAppointmentReminders().catch((err) =>
    console.error('[Notifications] Initial reminder check failed:', err)
  );
  setInterval(() => {
    notificationService.createUpcomingAppointmentReminders().catch((err) =>
      console.error('[Notifications] Reminder check failed:', err)
    );
  }, 15 * 60 * 1000).unref();
  const expireOverdueAppointments = () => {
    appointmentService.expireOverdueAppointments().catch((err) =>
      console.error('[Appointments] Expiration check failed:', err)
    );
  };
  expireOverdueAppointments();
  setInterval(expireOverdueAppointments, 60 * 1000).unref();

  // Create the demo doctor up front so patients and admins see it in doctor
  // lists before anyone has signed in with the demo credentials.
  if (config.demoDoctor.enabled) {
    provisionDemoDoctor()
      .then(({ email }) => console.log(`[Demo] Demo doctor account ready (${email})`))
      .catch((err) => console.error('[Demo] Unable to provision demo doctor account:', err));
  }
});
