// src/types/mui.d.ts or src/theme/custom-types.d.ts
import "@mui/material/styles";

declare module "@mui/material/styles" {
  interface TypeBackground {
    alternate: string; // Or the appropriate color type
  }
}
