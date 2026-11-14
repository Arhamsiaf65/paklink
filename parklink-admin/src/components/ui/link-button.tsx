"use client";

import type { MouseEvent } from "react";
import { useRouter } from "next/navigation";
import { Button, type ButtonProps } from "antd";

type LinkButtonProps = Omit<ButtonProps, "href" | "htmlType"> & { href: string };

const opensElsewhere = (event: MouseEvent) => event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0;

/**
 * An Ant Design button that is a real link (`<a href>`, so it can be opened in a new tab
 * and is announced as a link) but navigates client-side like next/link.
 */
export function LinkButton({ href, onClick, ...props }: LinkButtonProps) {
  const router = useRouter();

  return (
    <Button
      {...props}
      href={href}
      onClick={(event) => {
        onClick?.(event);
        const leavesThisTab = (props.target && props.target !== "_self") || /^https?:\/\//.test(href);
        if (event.defaultPrevented || opensElsewhere(event) || leavesThisTab) return;
        event.preventDefault();
        router.push(href);
      }}
    />
  );
}
