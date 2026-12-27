import { Story } from "@/components/landing/Story";
import { Welcome } from "@/components/landing/Welcome";
import { PageFrame } from "@/components/PageFrame";

export default function LandingPage() {
  return (
    <PageFrame landing>
      <Welcome />
      <Story />
    </PageFrame>
  );
}
