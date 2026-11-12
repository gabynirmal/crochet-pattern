import { Box, type BoxProps } from "@chakra-ui/react";

export function Container(props: BoxProps) {
  return (
    <Box
      maxW="var(--page-max)"
      mx="auto"
      px="var(--page-gutter)"
      w="full"
      {...props}
    />
  );
}
