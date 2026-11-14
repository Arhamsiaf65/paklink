"use client";

import { Collapse } from "antd";

export interface FaqItem {
  question: string;
  answer: string;
}

/** Questions that expand to show their answer, one at a time. */
export function FaqList({ items }: { items: FaqItem[] }) {
  return (
    <Collapse
      accordion
      size="large"
      expandIconPlacement="end"
      className="!bg-card"
      items={items.map((item) => ({
        key: item.question,
        label: <span className="font-medium text-text">{item.question}</span>,
        children: <p className="text-text-dim">{item.answer}</p>,
      }))}
    />
  );
}
