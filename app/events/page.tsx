import { events } from "@/lib/events";
import EventsExplorer from "@/components/EventsExplorer";
export const metadata = { title: "Events" };

export default function Page() {
  return <main className="page-shell events-page"><div className="page-inner"><EventsExplorer events={events} /></div></main>;
}
