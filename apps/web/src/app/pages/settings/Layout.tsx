// Import Dependencies
import { Outlet } from "react-router";

// Local Imports
import { Page } from "@/components/shared/Page";
import { Card } from "@/components/ui";

// ----------------------------------------------------------------------

export default function Settings() {
  return (
    <Page title="Profile">
      <Card className="h-full w-full p-4 sm:px-6 2xl:mx-auto 2xl:max-w-3xl">
        <Outlet />
      </Card>
    </Page>
  );
}
