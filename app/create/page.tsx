import type { Metadata } from "next";
import { Container } from "@/components/ui/Container";
import { PatternEditor } from "@/components/ui/PatternEditor";

export const metadata: Metadata = { title: "Create" };

export default function CreatePage() {
  return (
    <Container maxW="none" py={{ base: "4", md: "6" }}>
      <PatternEditor />
    </Container>
  );
}
