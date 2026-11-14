"use client";

import { useParams } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { Button, Card, Result } from "antd";
import { MobileFlowLayout } from "@/components/layout/mobile-flow-layout";
import { getApiErrorMessage } from "@/lib/api-error";
import { notify } from "@/lib/notify";
import { forgetRememberedDriver } from "@/services/event-vehicle.service";

/** Opened from the text message a driver gets at an event gate. Nothing is deleted until the button is pressed. */
export default function ForgetMePage() {
  const { token } = useParams<{ token: string }>();
  const forget = useMutation({
    mutationFn: () => forgetRememberedDriver(token),
    onError: (error) => notify.error(getApiErrorMessage(error, "Could not remove your details. Please try again.")),
  });

  return (
    <MobileFlowLayout caption="Your privacy">
      <Card>
        {forget.isSuccess ? (
          <Result status="success" title={<h1>You are forgotten</h1>} subTitle="Your number and plate have been deleted. Event gates will ask for your number again." />
        ) : (
          <>
            <h1 className="text-xl font-semibold text-text">Stop remembering me</h1>
            <p className="mt-1 mb-5 text-text-dim">
              At an event gate you agreed to let PakLink remember your phone number and number plate for 12 months. Press the button to delete them now.
            </p>
            <Button type="primary" size="large" block danger loading={forget.isPending} onClick={() => forget.mutate()}>
              Delete my details
            </Button>
          </>
        )}
      </Card>
    </MobileFlowLayout>
  );
}
