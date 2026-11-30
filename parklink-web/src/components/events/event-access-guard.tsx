"use client";

import { useEffect, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Button, Card, Result, Skeleton } from "antd";
import { LockOutlined } from "@ant-design/icons";
import { CopilotPanel } from "@/components/ai/copilot-panel";
import { useEventAccess } from "@/hooks/use-event-access";
import { eventBasePath, homeSection, sectionOfPath } from "@/lib/event-sections";
import { getApiErrorMessage } from "@/lib/api-error";

interface EventAccessGuardProps {
  eventId: string;
  children: ReactNode;
}

/**
 * Shows an event screen only to people whose role allows it. Opening the event lands staff on their own tool (the
 * gate for a gatekeeper, exit for a security guard); any other screen explains that it is not part of their role
 * instead of loading data the server would refuse. The Copilot is for people who run the event.
 */
export function EventAccessGuard({ eventId, children }: EventAccessGuardProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { data: access, isLoading, isError, error, refetch } = useEventAccess(eventId);

  const section = sectionOfPath(eventId, pathname);
  const allowed = Boolean(access && section && section.isAllowed(access));
  const home = access ? homeSection(access) : null;
  const redirectHome = Boolean(access && section?.key === "overview" && !allowed && home);

  useEffect(() => {
    if (redirectHome && home) router.replace(`${eventBasePath(eventId)}${home.path}`);
  }, [redirectHome, home, eventId, router]);

  if (isLoading || redirectHome) {
    return (
      <Card>
        <Skeleton active paragraph={{ rows: 6 }} />
      </Card>
    );
  }

  if (isError || !access) {
    return (
      <Card>
        <Result
          status="403"
          title="You can't open this event"
          subTitle={getApiErrorMessage(error, "You are not part of this event's team.")}
          extra={<Button onClick={() => refetch()}>Try again</Button>}
        />
      </Card>
    );
  }

  if (!allowed) {
    return (
      <Card>
        <Result
          icon={<LockOutlined className="!text-primary-text" />}
          title="Not part of your role"
          subTitle="This screen is for the event's organisers. Your tools are in the menu."
          extra={
            home && (
              <Button type="primary" onClick={() => router.push(`${eventBasePath(eventId)}${home.path}`)}>
                Go to {home.label}
              </Button>
            )
          }
        />
      </Card>
    );
  }

  const runsTheEvent = access.role === "OWNER" || access.role === "ORGANIZER";
  return (
    <>
      {children}
      {runsTheEvent && <CopilotPanel eventId={eventId} />}
    </>
  );
}
