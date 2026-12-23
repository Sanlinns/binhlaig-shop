import InstallApp from "@/components/pwa/InstallApp";
import { pwaMetadata } from "@/lib/pwa/apps";

export const metadata = pwaMetadata("checker");

export default function InstallCheckerPage() {
  return <InstallApp kind="checker"/>;
}
