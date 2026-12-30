import { Link } from "react-router-dom";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";

const guidelines = [
  {
    title: "Before you request a room",
    items: [
      "Compare the monthly rent, deposit and available-from date of each room, not only the property's starting price.",
      "Read the house rules, and check the match score with the people already living there.",
      "Look for the Verified Host badge. It means an admin has checked the owner's ID."
    ]
  },
  {
    title: "Before you pay or move in",
    items: [
      "Visit in person or by video call, and see the exact room you are taking.",
      "Get the rent, deposit, notice period and refund terms in a written agreement. CoLiving does not take payments.",
      "Ask which bills are included, and take dated photos of the room on the day you move in."
    ]
  },
  {
    title: "Living together",
    items: [
      "Agree early on cleaning, guests, quiet hours and shared costs.",
      "Tell the owner your move-out date as early as your agreement asks.",
      "If a problem isn't solved, report it from your profile and an admin will review it."
    ]
  }
];

const audiences = [
  {
    title: "For students",
    items: [
      "Ask your college's housing or student office about hostels and approved rentals nearby.",
      "Work out the daily travel cost before choosing a cheaper room further away.",
      "Filter by the Study Desk or Meals Included amenity if they matter to you.",
      "You can verify your profile with a student ID."
    ]
  },
  {
    title: "For working professionals",
    items: [
      "Ask your employer about relocation help or a rent allowance, and which documents it needs.",
      "If you work from home, check the WiFi and power backup, and set it in your preferences.",
      "Keep the signed agreement and rent receipts. You may need them as proof of address or for tax."
    ]
  }
];

function Checklist({ items }) {
  return (
    <ul className="mt-3 list-disc space-y-2 pl-4 text-sm leading-relaxed text-slate-600">
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}

export function ResourcesPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 space-y-10">
      <div>
        <Badge tone="purple">Resources</Badge>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">
          Housing Guidelines and Resources
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-slate-600">
          Practical checks for finding, joining and living in a shared home. This is general
          guidance, not legal advice.
        </p>
      </div>

      <section aria-labelledby="listings" className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-slate-950 p-6 text-white">
        <div>
          <h2 id="listings" className="text-lg font-bold">Property listings</h2>
          <p className="mt-1 text-sm text-slate-300">
            Browse approved rooms by budget, location, room type and amenities.
          </p>
        </div>
        <Link to="/spaces">
          <Button variant="secondary">Explore spaces</Button>
        </Link>
      </section>

      <section aria-labelledby="guidelines">
        <h2 id="guidelines" className="text-xl font-bold text-slate-950">Housing guidelines</h2>
        <div className="mt-4 grid gap-5 md:grid-cols-3">
          {guidelines.map((group) => (
            <Card key={group.title} className="p-6">
              <h3 className="text-base font-semibold text-slate-950">{group.title}</h3>
              <Checklist items={group.items} />
            </Card>
          ))}
        </div>
      </section>

      <section aria-labelledby="accommodation">
        <h2 id="accommodation" className="text-xl font-bold text-slate-950">
          Student and professional accommodation
        </h2>
        <div className="mt-4 grid gap-5 md:grid-cols-2">
          {audiences.map((group) => (
            <Card key={group.title} className="p-6">
              <h3 className="text-base font-semibold text-slate-950">{group.title}</h3>
              <Checklist items={group.items} />
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}
