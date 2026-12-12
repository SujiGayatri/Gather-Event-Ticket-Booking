import React, { useState } from "react";
import { CalendarDays, MapPin } from "lucide-react";
import { currency, date, blank } from "./eventFields";
export function EventCard({ event: e, admin, act, edit }) {
  const [n, setN] = useState(1),
    [extra, setExtra] = useState(1);
  const closed = e.seats === 0 || new Date(e.date) <= new Date();
  return (
    <article className="panel event">
      <div className="flex justify-between items-center">
        <span className="tag">{e.category}</span>
        <small>{e.code}</small>
      </div>
      <h2>{e.name}</h2>
      <p>
        <MapPin size={16} />
        {e.venue}
      </p>
      <p>
        <CalendarDays size={16} />
        {date(e.date)}
      </p>
      <div className="flex justify-between items-center">
        <strong className="text-xl">{currency(e.price)}</strong>
        <span>{e.seats} seats left</span>
      </div>
      {!admin && (
        <form
          className="flex gap-2"
          onSubmit={(x) => {
            x.preventDefault();
            if (
              !window.confirm(
                `Book ${n} ticket(s) for ${e.name} for ${currency(n * e.price)}?`,
              )
            )
              return;
            act(
              `/events/${e.id}/book`,
              "POST",
              { tickets: Number(n) },
              "Tickets booked",
            );
          }}
        >
          <input
            aria-label="Ticket quantity"
            type="number"
            min="1"
            max={Math.max(1, e.seats)}
            value={n}
            onChange={(x) => setN(x.target.value)}
            disabled={closed}
            required
          />
          <button className="primary flex-1" disabled={closed}>
            {closed ? "Unavailable" : "Book tickets"}
          </button>
        </form>
      )}
      {admin && (
        <div className="border-t pt-3 space-y-2">
          <div className="flex gap-2">
            <button onClick={() => edit(e)}>Edit</button>
            <button
              onClick={() => {
                if (confirm("Delete this event?"))
                  act(`/events/${e.id}`, "DELETE", undefined, "Event deleted");
              }}
            >
              Delete
            </button>
          </div>
          <form
            className="flex gap-2"
            onSubmit={(x) => {
              x.preventDefault();
              act(
                `/events/${e.id}/add-seats`,
                "POST",
                { seats: Number(extra) },
                "Seats added",
              );
            }}
          >
            <input
              aria-label="Extra seats"
              type="number"
              min="1"
              required
              value={extra}
              onChange={(x) => setExtra(x.target.value)}
            />
            <button>Add seats</button>
          </form>
        </div>
      )}
    </article>
  );
}
export function Editor({ initial, save, close }) {
  const [f, setF] = useState(initial);
  return (
    <form
      className="panel grid sm:grid-cols-2 gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        save({
          ...f,
          date: new Date(f.date).toISOString(),
          price: Number(f.price),
          seats: Number(f.seats),
        });
      }}
    >
      <h2 className="sm:col-span-2">{f.id ? "Edit event" : "Create event"}</h2>
      {Object.keys(blank).map((k) => (
        <label key={k}>
          {k === "date" ? "Date and time" : k}
          <input
            required
            type={
              k === "date"
                ? "datetime-local"
                : ["price", "seats"].includes(k)
                  ? "number"
                  : "text"
            }
            min={["price", "seats"].includes(k) ? 0 : undefined}
            step={k === "price" ? "0.01" : k === "seats" ? "1" : undefined}
            value={f[k]}
            onChange={(e) => setF({ ...f, [k]: e.target.value })}
          />
        </label>
      ))}
      <div className="flex gap-2">
        <button className="primary">Save event</button>
        <button type="button" onClick={close}>
          Close
        </button>
      </div>
    </form>
  );
}
