import { openDb, transaction } from "./db.js";

const db = openDb(process.env.DB_PATH || "events.sqlite");
const program = [
  [
    "JAZZ",
    "Jazz at the Courtyard",
    "Bengaluru Arts Centre",
    "Concert",
    350,
    80,
  ],
  [
    "TECH",
    "Community Tech Exchange",
    "Pune Innovation Centre",
    "Conference",
    600,
    120,
  ],
  [
    "STAGE",
    "An Evening of Short Plays",
    "Chennai Studio Theatre",
    "Theatre",
    250,
    45,
  ],
  ["RUN", "Lakeside Sunday Run", "Hyderabad Lake Park", "Sports", 150, 60],
];
try {
  const inserted = transaction(db, () => {
    const insert = db.prepare(
      "INSERT INTO events(code,name,venue,category,date,price,seats) VALUES(?,?,?,?,?,?,?) ON CONFLICT(code) DO NOTHING",
    );
    return program.reduce(
      (count, [code, name, venue, category, price, seats], index) => {
        const date = new Date();
        date.setDate(date.getDate() + 7 * (index + 1));
        date.setHours(18, 30, 0, 0);
        return (
          count +
          insert.run(
            "DEMO-" + code + "-" + date.toISOString().slice(0, 10),
            name,
            venue,
            category,
            date.toISOString(),
            price * 100,
            seats,
          ).changes
        );
      },
      0,
    );
  });
  console.log("Demo events added:", inserted);
} finally {
  db.close();
}
