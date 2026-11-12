import type { Metadata } from "next";
import { Container } from "@/components/ui/Container";
import { PatternEditor } from "@/components/ui/PatternEditor";

export const metadata: Metadata = { title: "Edit pattern" };

export default async function EditPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <Container maxW="1800px" py={{ base: "4", md: "6" }}>
      <PatternEditor id={id} />
    </Container>
  );
}
