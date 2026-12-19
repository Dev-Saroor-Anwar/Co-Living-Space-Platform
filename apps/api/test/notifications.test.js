import { describe, expect, it } from "vitest";
import { bookingNotifications } from "../src/services/notifications.js";

const ctx = {
  id: 7,
  tenant_id: 11,
  owner_id: 22,
  tenant_name: "Asha",
  room_title: "Room A",
  property_name: "Green Nest",
  move_in_date: "2027-01-05",
  owner_notes: ""
};

describe("bookingNotifications", () => {
  it("tells the owner about a new request", () => {
    const [n, ...rest] = bookingNotifications("requested", ctx);
    expect(rest).toHaveLength(0);
    expect(n.userId).toBe(22);
    expect(n.type).toBe("booking_requested");
    expect(n.title).toContain("Green Nest");
    expect(n.body).toContain("Asha");
    expect(n.body).toContain("2027-01-05");
    expect(n.link).toBe("/owner");
  });

  it("confirms an approval to the tenant", () => {
    const [n] = bookingNotifications("approved", ctx);
    expect(n.userId).toBe(11);
    expect(n.title).toBe("Your booking at Green Nest is confirmed");
    expect(n.link).toBe("/bookings");
  });

  it("includes the owner's note on rejection", () => {
    const [n] = bookingNotifications("rejected", { ...ctx, owner_notes: "Room taken" });
    expect(n.userId).toBe(11);
    expect(n.body).toContain('"Room taken"');
  });

  it("tells only the owner when the tenant cancels", () => {
    const list = bookingNotifications("cancelled", ctx, { actorRole: "tenant" });
    expect(list.map((n) => n.userId)).toEqual([22]);
    expect(list[0].body).toContain("Asha cancelled");
  });

  it("tells both sides when an admin cancels", () => {
    const list = bookingNotifications("cancelled", ctx, { actorRole: "admin" });
    expect(list.map((n) => n.userId)).toEqual([22, 11]);
  });

  it("ignores unknown events", () => {
    expect(bookingNotifications("something", ctx)).toEqual([]);
  });
});

describe("bookingNotifications moved_out", () => {
  it("tells the tenant their stay ended, with the date", () => {
    const list = bookingNotifications("moved_out", { ...ctx, moved_out_on: "2027-03-01" });
    expect(list).toHaveLength(1);
    expect(list[0].userId).toBe(11);
    expect(list[0].type).toBe("booking_completed");
    expect(list[0].title).toBe("Your stay at Green Nest has ended");
    expect(list[0].body).toContain("2027-03-01");
    expect(list[0].link).toBe("/bookings");
  });
});
