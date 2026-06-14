// Holds the Socket.io server instance so routes can emit events.
let io = null;

export function setIo(instance) {
  io = instance;
}

export function getIo() {
  return io;
}

// Emit to the room for a given business: `business:{id}`
export function emitToBusiness(businessId, event, data) {
  if (!io) return;
  io.to(`business:${businessId}`).emit(event, data);
}
