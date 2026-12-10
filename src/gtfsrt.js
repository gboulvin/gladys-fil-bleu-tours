// -----------------------------------------------------------------------------
// Minimal GTFS-realtime decoder (trip updates only).
//
// The Fil Bleu real-time feed is a Protocol Buffers message. The SDK is the
// only runtime dependency allowed here, so instead of pulling a protobuf
// library we read the handful of fields we need (wire format: varint, 64-bit,
// length-delimited, 32-bit) and skip the rest.
// -----------------------------------------------------------------------------

function readVarint(buf, pos) {
  let result = 0;
  let shift = 0;
  let p = pos;
  for (;;) {
    if (p >= buf.length) {
      throw new Error('Truncated protobuf message');
    }
    const byte = buf[p];
    p += 1;
    // Multiplication rather than << : timestamps exceed 32 bits.
    result += (byte & 0x7f) * 2 ** shift;
    if ((byte & 0x80) === 0) {
      return [result, p];
    }
    shift += 7;
  }
}

/**
 * Walk the fields of a message, calling `visit(fieldNumber, value)` where
 * `value` is a number (varint) or a Buffer (length-delimited).
 */
function walk(buf, visit) {
  let pos = 0;
  while (pos < buf.length) {
    let tag;
    [tag, pos] = readVarint(buf, pos);
    const field = Math.floor(tag / 8);
    const wire = tag % 8;
    if (wire === 0) {
      let value;
      [value, pos] = readVarint(buf, pos);
      visit(field, value);
    } else if (wire === 2) {
      let length;
      [length, pos] = readVarint(buf, pos);
      if (pos + length > buf.length) {
        throw new Error('Truncated protobuf message');
      }
      visit(field, buf.subarray(pos, pos + length));
      pos += length;
    } else if (wire === 1) {
      pos += 8;
    } else if (wire === 5) {
      pos += 4;
    } else {
      throw new Error(`Unsupported protobuf wire type ${wire}`);
    }
  }
}

function parseStopTimeEvent(buf) {
  const event = {};
  walk(buf, (field, value) => {
    if (field === 1) {
      // `delay` is a signed int32 sent as a 64-bit two's complement varint.
      event.delay = value > 2 ** 63 ? value - 2 ** 64 : value;
    } else if (field === 2) {
      event.time = value;
    }
  });
  return event;
}

function parseStopTimeUpdate(buf) {
  const update = {};
  walk(buf, (field, value) => {
    if (field === 1) update.stopSequence = value;
    else if (field === 2) update.arrival = parseStopTimeEvent(value);
    else if (field === 3) update.departure = parseStopTimeEvent(value);
    else if (field === 4) update.stopId = value.toString('utf8');
    else if (field === 5) update.relationship = value; // 1 = SKIPPED
  });
  return update;
}

function parseTripDescriptor(buf) {
  const trip = {};
  walk(buf, (field, value) => {
    if (field === 1) trip.tripId = value.toString('utf8');
    else if (field === 3) trip.startDate = value.toString('utf8');
    else if (field === 4)
      trip.relationship = value; // 3 = CANCELED
    else if (field === 5) trip.routeId = value.toString('utf8');
    else if (field === 6) trip.directionId = value;
  });
  return trip;
}

function parseTripUpdate(buf) {
  const update = { stopTimeUpdates: [] };
  walk(buf, (field, value) => {
    if (field === 1) update.trip = parseTripDescriptor(value);
    else if (field === 2) update.stopTimeUpdates.push(parseStopTimeUpdate(value));
  });
  return update;
}

/**
 * Decode a GTFS-realtime FeedMessage into `{ timestamp, tripUpdates }`.
 * @param {Buffer|Uint8Array} data
 */
export function decodeTripUpdates(data) {
  const feed = { timestamp: 0, tripUpdates: [] };
  walk(Buffer.from(data), (field, value) => {
    if (field === 1) {
      walk(value, (headerField, headerValue) => {
        if (headerField === 3) feed.timestamp = headerValue;
      });
    } else if (field === 2) {
      walk(value, (entityField, entityValue) => {
        if (entityField === 3) feed.tripUpdates.push(parseTripUpdate(entityValue));
      });
    }
  });
  return feed;
}
