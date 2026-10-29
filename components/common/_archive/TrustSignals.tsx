import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Container from "@mui/material/Container";
import SecurityIcon from "@mui/icons-material/Security";
import PaymentIcon from "@mui/icons-material/Payment";
import SmartToyIcon from "@mui/icons-material/SmartToy";
import VerifiedUserIcon from "@mui/icons-material/VerifiedUser";

export default function TrustSignals() {
  return (
    <Box
      component="section"
      sx={{
        py: { xs: 6, md: 8 },
        bgcolor: "background.paper",
      }}
    >
      <Container maxWidth="lg">
        <Typography
          variant="h5"
          align="center"
          color="text.primary"
          sx={{ mb: 6, fontWeight: 600 }}
        >
          Trusted Technology & Security
        </Typography>
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: {
              xs: "1fr",
              sm: "repeat(2, 1fr)",
              md: "repeat(4, 1fr)",
            },
            gap: { xs: 4, md: 5 },
          }}
        >
          <Box sx={{ textAlign: "center" }}>
            <SecurityIcon
              sx={{ fontSize: 48, color: "primary.main", mb: 2 }}
            />
            <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 1 }}>
              Secured by Auth0
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Enterprise-grade authentication
            </Typography>
          </Box>

          <Box sx={{ textAlign: "center" }}>
            <PaymentIcon
              sx={{ fontSize: 48, color: "primary.main", mb: 2 }}
            />
            <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 1 }}>
              Payments by Lemon Squeezy
            </Typography>
            <Typography variant="body2" color="text.secondary">
              PCI-compliant secure payments
            </Typography>
          </Box>

          <Box sx={{ textAlign: "center" }}>
            <SmartToyIcon
              sx={{ fontSize: 48, color: "primary.main", mb: 2 }}
            />
            <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 1 }}>
              Powered by Leading AI
            </Typography>
            <Typography variant="body2" color="text.secondary">
              OpenAI, Anthropic, Google & Zai
            </Typography>
          </Box>

          <Box sx={{ textAlign: "center" }}>
            <VerifiedUserIcon
              sx={{ fontSize: 48, color: "primary.main", mb: 2 }}
            />
            <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 1 }}>
              Secure & Encrypted
            </Typography>
            <Typography variant="body2" color="text.secondary">
              HTTPS encryption & secure authentication
            </Typography>
          </Box>
        </Box>
      </Container>
    </Box>
  );
}
