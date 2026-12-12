import React, { useState, useEffect } from "react";
import { Ticket, Search, LogOut } from "lucide-react";
import { api } from "./api";
import Auth from "./Auth";
import { EventCard, Editor } from "./EventCard";
import { currency, date, blank } from "./eventFields";
export default function App() {
  const [session, setSession] = useState(() => {
      try {
        return JSON.parse(localStorage.getItem("gather_session"));
      } catch {
        return null;
      }
    }),
    [page, setPage] = useState(
      location.hash === "#/bookings" ? "bookings" : "events",
    ),
    [events, setEvents] = useState([]),
    [bookings, setBookings] = useState([]),
    [filters, setFilters] = useState({}),
    [editor, setEditor] = useState(null),
    [notice, setNotice] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const [overview, setOverview] = useState(null),
    [loading, setLoading] = useState(false);
  const version = React.useRef(0);
  const token = session?.token,
    admin = session?.user.role === "admin";
  function login(s) {
    setSession(s);
    localStorage.setItem("gather_session", JSON.stringify(s));
  }
  function logout() {
    version.current++;
    setOverview(null);
    setLoading(false);
    localStorage.removeItem("gather_session");
    setSession(null);
    setPage("events");
    setEditor(null);
    setNotice("");
    setError("");
    setFilters({});
    setEvents([]);
    setBookings([]);
  }
  async function load(p = page, f = filters) {
    if (!token) return;
    const id = ++version.current;
    setLoading(true);
    setError("");
    try {
      const query = new URLSearchParams(
        Object.entries(f).filter(([, v]) => v !== ""),
      );
      const result = await api(
        admin
          ? "/admin/events?" + query
          : p === "events"
            ? "/events/search?" + query
            : "/bookings/me",
        { token },
      );
      if (id !== version.current) return;
      if (admin) {
        setEvents(result.events);
        setOverview(result.overview);
      } else if (p === "events") setEvents(result);
      else setBookings(result);
    } catch (e) {
      if (id === version.current) {
        if (e.status === 401) logout();
        setError(e.message);
      }
    } finally {
      if (id === version.current) setLoading(false);
    }
  }
  useEffect(() => {
    function route() {
      const next =
        admin || location.hash !== "#/bookings" ? "events" : "bookings";
      setPage(next);
      const hash = !token
        ? "#/login"
        : admin
          ? "#/admin"
          : next === "events"
            ? "#/events"
            : "#/bookings";
      if (location.hash !== hash) history.replaceState(null, "", hash);
    }
    route();
    window.addEventListener("hashchange", route);
    return () => window.removeEventListener("hashchange", route);
  }, [token, admin]);
  useEffect(() => {
    load();
    return () => {
      version.current++;
    };
  }, [token, page]);
  async function act(path, method, body, message) {
    if (busy) return false;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await api(path, { method, body, token });
      setNotice(message);
      await load();
      return true;
    } catch (e) {
      setError(e.message);
      return false;
    } finally {
      setBusy(false);
    }
  }
  if (!session) return <Auth onLogin={login} />;
  return (
    <>
      <header>
        <div className="nav">
          <strong className="brand">
            <Ticket /> gather.
          </strong>
          <nav>
            <button
              className={page === "events" ? "active" : ""}
              onClick={() => (location.hash = admin ? "/admin" : "/events")}
            >
              {admin ? "Event management" : "Explore"}
            </button>
            {!admin && (
              <button
                className={page === "bookings" ? "active" : ""}
                onClick={() => (location.hash = "/bookings")}
              >
                My bookings
              </button>
            )}
            <button onClick={logout}>
              <LogOut size={16} /> Sign out
            </button>
          </nav>
        </div>
      </header>
      <main className="shell">
        <section className="banner">
          <span className="uppercase tracking-widest text-xs">
            {admin ? "Administrator workspace" : "Your next experience"}
          </span>
          <h1>
            {admin
              ? "Event management"
              : page === "events"
                ? "Find your next event."
                : "Your tickets, all in one place."}
          </h1>
          <p>Welcome, {session.user.name}.</p>
        </section>
        {admin && overview && (
          <section className="metrics">
            {[
              ["Total events", overview.total],
              ["Upcoming events", overview.upcoming],
              ["Available seats", overview.seats],
            ].map(([label, value]) => (
              <div key={label}>
                <span>{label}</span>
                <strong>{value}</strong>
              </div>
            ))}
          </section>
        )}
        {loading && <p role="status">Loading…</p>}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        {notice && (
          <p className="success" role="status">
            {notice}
          </p>
        )}
        {busy && <p role="status">Saving…</p>}
        {page === "events" ? (
          <>
            <form
              className="panel grid grid-cols-2 md:grid-cols-4 gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                load("events", filters);
              }}
            >
              {[
                ["name", "Event name", "text"],
                ["venue", "Venue", "text"],
                ["category", "Category", "text"],
                ["from", "From date", "date"],
                ["to", "To date", "date"],
                ["minPrice", "Min price", "number"],
                ["maxPrice", "Max price", "number"],
              ].map(([k, label, type]) => (
                <label key={k}>
                  {label}
                  <input
                    type={type}
                    step={type === "number" ? "0.01" : undefined}
                    min={type === "number" ? 0 : undefined}
                    value={filters[k] || ""}
                    onChange={(e) =>
                      setFilters({ ...filters, [k]: e.target.value })
                    }
                  />
                </label>
              ))}
              <div className="flex items-end gap-2">
                <button className="primary">
                  <Search size={16} /> Search
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFilters({});
                    load("events", {});
                  }}
                >
                  Reset
                </button>
              </div>
            </form>
            {admin && (
              <button
                className="primary self-start"
                onClick={() => setEditor({ ...blank })}
              >
                + Create event
              </button>
            )}
            {editor && (
              <Editor
                key={editor.id || "new"}
                initial={editor}
                close={() => setEditor(null)}
                save={async (f) => {
                  if (
                    await act(
                      f.id ? `/events/${f.id}` : "/events",
                      f.id ? "PUT" : "POST",
                      f,
                      "Event saved",
                    )
                  )
                    setEditor(null);
                }}
              />
            )}
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {events.map((e) => (
                <EventCard
                  key={e.id}
                  event={e}
                  admin={admin}
                  act={act}
                  edit={(e) => {
                    const d = new Date(e.date);
                    setEditor({
                      ...e,
                      date: new Date(
                        d.getTime() - d.getTimezoneOffset() * 60000,
                      )
                        .toISOString()
                        .slice(0, 16),
                    });
                  }}
                />
              ))}
            </div>
            {!loading && !error && !events.length && (
              <p className="panel">No upcoming events match your search.</p>
            )}
          </>
        ) : (
          <div className="space-y-3">
            {bookings.map((b) => (
              <article
                className="panel flex flex-wrap justify-between items-center gap-4"
                key={b.id}
              >
                <div>
                  <span className="tag">{b.status}</span>
                  <h2>{b.name}</h2>
                  <p>
                    {date(b.date)} · {b.venue}
                  </p>
                  <p>
                    {b.tickets} ticket(s) · {currency(b.totalPrice)}
                  </p>
                  <small>Booked {date(b.bookedAt)}</small>
                </div>
                <button
                  disabled={
                    b.status !== "confirmed" || new Date(b.date) <= new Date()
                  }
                  onClick={() => {
                    if (confirm("Cancel this booking?"))
                      act(
                        `/bookings/${b.id}/cancel`,
                        "POST",
                        {},
                        "Booking cancelled",
                      );
                  }}
                >
                  Cancel booking
                </button>
              </article>
            ))}
            {!loading && !error && !bookings.length && (
              <p className="panel">You have no bookings yet.</p>
            )}
          </div>
        )}
      </main>
    </>
  );
}
