import { EventStatus, EventType, RelationType, RoomEvent } from "matrix-js-sdk";
import type { MatrixClient, MatrixEvent, Room, Thread } from "matrix-js-sdk";

/** Thread replies we've submitted that the server hasn't synced back yet, oldest first. */
const pendingReplies = new WeakMap<Room, MatrixEvent[]>();

/**
 * Keep track of messages being sent.
 *
 * The SDK shows unsent messages in the main timeline right away, but leaves thread replies out of
 * the thread until they come back from the server, so we remember those ourselves.
 */
export function trackPendingMessages(client: MatrixClient): void {
  client.on(RoomEvent.LocalEchoUpdated, (ev, room) => {
    if (ev.status === EventStatus.NOT_SENT && ev.getType() === EventType.RoomMessage) {
      // The composer shows the error and gives the text back, so don't leave a dead copy behind.
      // This fires the event again, with status CANCELLED.
      client.cancelPendingEvent(ev);
      return;
    }
    if (!ev.isRelation(RelationType.Thread)) return;
    const others = (pendingReplies.get(room) ?? []).filter((e) => e !== ev);
    const done = ev.status === null || ev.status === EventStatus.CANCELLED;
    pendingReplies.set(room, done ? others : [...others, ev].sort((a, b) => a.localTimestamp - b.localTimestamp));
  });
}

/** Replies to this thread that are on their way but not part of its timeline yet. */
export function pendingThreadReplies(room: Room, thread: Thread): MatrixEvent[] {
  return (pendingReplies.get(room) ?? []).filter(
    (e) => e.threadRootId === thread.id && !thread.events.some((t) => t.getId() === e.getId()),
  );
}
