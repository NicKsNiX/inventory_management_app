// material-ui
import Box from '@mui/material/Box';

// ==============================|| AUTH BLUR BACK SVG ||============================== //

const AuthBackground = () => {
  return (
    <Box sx={{ position: 'absolute', inset: 0, width: '100%', height: '100%', zIndex: -1 }}>
      {/* background image */}
      <Box
        component="img"
        src="assets/images/bgLogin.png"
        alt="auth background"
        sx={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          zIndex: -2
        }}
      />

      {/* color overlay — adjust gradient / opacity / colors as needed */}
      <Box
        sx={{
          position: 'absolute',
          inset: 0,
          zIndex: -1,
          // example: purple -> cyan gradient with 40% opacity
           background: 'radial-gradient(circle at 50% 50%, #016efcea 0%, #24187bf1 100%)',
          // For a single solid tint, use: backgroundColor: 'rgba(0,0,0,0.4)'
          // To blend mode instead of overlay opacity, you can add: mixBlendMode: 'multiply'
        }}
      />
    </Box>
  );
};

export default AuthBackground;
