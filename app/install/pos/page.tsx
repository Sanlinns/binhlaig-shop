import InstallApp from "@/components/pwa/InstallApp";
import { pwaMetadata } from "@/lib/pwa/apps";

export const metadata = pwaMetadata("pos");

export default function InstallPOSPage() {
  return <InstallApp kind="pos"/>;
}
