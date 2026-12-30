import pool from "../db/pool.js";
import { isReservedAddress, sendNotificationEmail } from "./mailer.js";

// Saves an in-app notification and, unless email is false, emails a copy.
// The email goes out in the background: a mail failure is logged but never
// breaks the action that caused the notification (a booking, for example).
export async function notify({ userId, type, title, body = "", link = null, email = true }) {
  const result = await pool.query(
    `INSERT INTO notifications (user_id, type, title, body, link)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id`,
    [userId, type, title, body, link]
  );

  if (email) {
    emailUser(userId, { title, body, link }).catch((err) => {
      console.error(`Failed to email notification ${result.rows[0].id} to user ${userId}: ${err.message}`);
    });
  }

  return result.rows[0];
}

async function emailUser(userId, { title, body, link }) {
  const userRes = await pool.query(
    "SELECT name, email, is_active FROM users WHERE id = $1",
    [userId]
  );
  const user = userRes.rows[0];
  if (!user || !user.is_active) return;
  if (isReservedAddress(user.email)) return;
  await sendNotificationEmail({ to: user.email, name: user.name, title, body, link });
}

// Everything needed to describe a booking in a notification.
export async function bookingContext(bookingId) {
  const result = await pool.query(
    `SELECT b.id, b.status, b.move_in_date, b.moved_out_on, b.owner_notes, b.tenant_id,
            r.title AS room_title,
            p.name AS property_name, p.owner_id,
            t.name AS tenant_name
     FROM bookings b
     JOIN rooms r ON r.id = b.room_id
     JOIN properties p ON p.id = r.property_id
     JOIN users t ON t.id = b.tenant_id
     WHERE b.id = $1`,
    [bookingId]
  );
  return result.rows[0] || null;
}

// Builds the notifications for a booking event. Kept free of database calls
// so the wording and recipients can be unit-tested.
export function bookingNotifications(event, ctx, { actorRole } = {}) {
  const place = `${ctx.room_title} at ${ctx.property_name}`;
  const note = ctx.owner_notes ? ` Note from the owner: "${ctx.owner_notes}"` : "";

  switch (event) {
    case "requested":
      return [
        {
          userId: ctx.owner_id,
          type: "booking_requested",
          title: `New booking request for ${ctx.property_name}`,
          body: `${ctx.tenant_name} wants to move into ${place} on ${ctx.move_in_date}. Approve or reject it from your dashboard.`,
          link: "/owner"
        }
      ];
    case "approved":
      return [
        {
          userId: ctx.tenant_id,
          type: "booking_approved",
          title: `Your booking at ${ctx.property_name} is confirmed`,
          body: `The owner approved your request for ${place}. Your move-in date is ${ctx.move_in_date}.${note}`,
          link: "/bookings"
        }
      ];
    case "rejected":
      return [
        {
          userId: ctx.tenant_id,
          type: "booking_rejected",
          title: `Your booking at ${ctx.property_name} was declined`,
          body: `The owner couldn't accept your request for ${place}.${note} You can browse other spaces and send a new request.`,
          link: "/spaces"
        }
      ];
    case "cancelled": {
      const list = [
        {
          userId: ctx.owner_id,
          type: "booking_cancelled",
          title: `Booking cancelled for ${ctx.property_name}`,
          body:
            actorRole === "admin"
              ? `An admin cancelled ${ctx.tenant_name}'s booking for ${place}.`
              : `${ctx.tenant_name} cancelled their booking for ${place}.`,
          link: "/owner"
        }
      ];
      if (actorRole === "admin") {
        list.push({
          userId: ctx.tenant_id,
          type: "booking_cancelled",
          title: `Your booking at ${ctx.property_name} was cancelled`,
          body: `An admin cancelled your booking for ${place}. Contact support if this is unexpected.`,
          link: "/bookings"
        });
      }
      return list;
    }
    case "moved_out":
      return [
        {
          userId: ctx.tenant_id,
          type: "booking_completed",
          title: `Your stay at ${ctx.property_name} has ended`,
          body: `The owner marked you as moved out of ${place} on ${ctx.moved_out_on}. Thanks for staying! You can find your next place any time.`,
          link: "/bookings"
        }
      ];
    default:
      return [];
  }
}

// Sends every notification for a booking event. Errors are logged, not thrown,
// because the booking itself has already been saved.
export async function notifyBookingEvent(event, bookingId, options) {
  try {
    const ctx = await bookingContext(bookingId);
    if (!ctx) return;
    for (const n of bookingNotifications(event, ctx, options)) {
      await notify(n);
    }
  } catch (err) {
    console.error(`Failed to create ${event} notifications for booking ${bookingId}: ${err.message}`);
  }
}

const verificationMessages = {
  verified: {
    type: "id_verified",
    title: "Your ID is verified",
    body: "An admin checked your ID and approved it. Your profile now shows as verified."
  },
  rejected: {
    type: "id_rejected",
    title: "Your ID wasn't approved",
    body: "An admin couldn't approve the ID you submitted. Upload a clear photo or PDF of it again under Profile Verification on your profile."
  }
};

// Tells a user that an admin verified or rejected their ID. Other statuses send
// nothing. Errors are logged, not thrown, because the decision is already saved.
export async function notifyVerification(userId, status) {
  const message = verificationMessages[status];
  if (!message) return;
  try {
    await notify({ userId, link: "/profile", ...message });
  } catch (err) {
    console.error(`Failed to create ${status} ID notification for user ${userId}: ${err.message}`);
  }
}

// Tells an owner that an admin approved or rejected their listing.
export async function notifyListingDecision(property) {
  const { owner_id: userId, name, approval_status: status } = property;
  const message = {
    approved: {
      type: "listing_approved",
      title: `${name} is approved`,
      body: "Your listing is live on Explore Spaces and tenants can request its rooms."
    },
    rejected: {
      type: "listing_rejected",
      title: `${name} wasn't approved`,
      body: "An admin didn't approve this listing. Check its details in the Owner Portal, then save your changes to send it for review again."
    }
  }[status];
  if (!message) return;
  try {
    await notify({ userId, link: "/owner", ...message });
  } catch (err) {
    console.error(`Failed to create ${status} notification for property ${property.id}: ${err.message}`);
  }
}
