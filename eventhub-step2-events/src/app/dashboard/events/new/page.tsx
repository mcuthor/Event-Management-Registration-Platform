import { requireOrg } from "@/lib/auth";
import EventForm from "@/components/EventForm";

export default async function NewEventPage() {
  const org = await requireOrg();
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="font-display text-3xl font-bold">Create event</h1>
      <p className="mb-6 text-sm text-ink/70">Three short steps. The event stays a draft until you publish it.</p>
      <EventForm
        mode="create"
        initial={{
          title: "", category: "", description: "", date: "", startTime: "", endTime: "",
          mode: "OFFLINE", venue: "", onlineLink: "",
          organizerName: org.name, contactEmail: org.email, contactPhone: org.phone,
          maxRegistrations: "", regStart: "", regEnd: "", bannerUrl: null, logoUrl: null,
          tickets: [{ name: "General", quantity: "" }],
        }}
      />
    </div>
  );
}
