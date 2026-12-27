import { Suspense } from "react";
import ReportLoader from "@/components/reports/ReportLoader";
import Loading from "./loading";

export default function ReportsPage() {
  return <Suspense fallback={<Loading />}><ReportLoader /></Suspense>;
}