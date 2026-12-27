import type { Metadata } from "next";
import { Todo } from "@/components/todo/Todo";

export const metadata: Metadata = { title: "To-do" };

export default function TodoPage() {
  return <Todo />;
}
