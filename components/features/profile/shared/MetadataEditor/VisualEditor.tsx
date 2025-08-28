import React, { Suspense } from "react";
import Chip from "@mui/material/Chip";
import Typography from "@mui/material/Typography";
import { useTheme } from "@mui/material/styles";

import NullEditor from "./field-editors/NullEditor";
import StringEditor from "./field-editors/StringEditor";
import NumberEditor from "./field-editors/NumberEditor";
import BooleanEditor from "./field-editors/BooleanEditor";
const ArrayEditor = React.lazy(() => import("./field-editors/ArrayEditor"));
const ObjectEditor = React.lazy(() => import("./field-editors/ObjectEditor"));

export interface VisualEditorProps {
  data: unknown;
  path: (string | number)[];
  parentData: unknown;
  onUpdate: (newRootData: unknown) => void;
}

const VisualEditor: React.FC<VisualEditorProps> = ({
  data,
  path,
  parentData,
  onUpdate,
}) => {
  const theme = useTheme();
  const commonProps = {
    path,
    parentData,
    onUpdate: (newRootDataFromChild: unknown) => {
      onUpdate(newRootDataFromChild);
    },
  };

  if (data === null) {
    return <NullEditor />;
  }

  if (typeof data === "boolean") {
    return <BooleanEditor value={data} {...commonProps} />;
  }

  if (typeof data === "number") {
    return <NumberEditor value={data} {...commonProps} />;
  }

  if (typeof data === "string") {
    return <StringEditor value={data} {...commonProps} />;
  }

  if (Array.isArray(data)) {
    return (
      <Suspense
        fallback={
          <Typography variant="caption">Loading Array Editor...</Typography>
        }
      >
        <ArrayEditor value={data} {...commonProps} />
      </Suspense>
    );
  }

  if (typeof data === "object") {
    return (
      <Suspense
        fallback={
          <Typography variant="caption">Loading Object Editor...</Typography>
        }
      >
        <ObjectEditor
          value={data as Record<string, unknown>}
          {...commonProps}
        />
      </Suspense>
    );
  }

  return (
    <Chip
      label={`Unknown type: ${typeof data}`}
      color="error"
      size="small"
      variant="outlined"
      sx={{ m: theme.spacing(0.5) }}
    />
  );
};

export default VisualEditor;
