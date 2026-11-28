import LogoutButton from "@/components/logout-button";
import { MeSection } from "@/components/me/me-section";

const Page = () => (
  <div className="flex h-full w-full flex-col items-center justify-center gap-4">
    <MeSection />
    <LogoutButton />
  </div>
);

export default Page;
