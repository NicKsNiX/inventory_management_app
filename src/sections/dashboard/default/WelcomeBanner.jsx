import { useState, useEffect } from 'react';
import axios from 'axios';
import Grid from '@mui/material/Grid';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import Box from '@mui/material/Box';
import MainCard from 'components/MainCard';
import cardBack from 'assets/images/widget/img-dropbox-bg.svg';
import { ScanBarcode } from 'iconsax-reactjs';

export default function WelcomeBanner() {
  const [cardsData, setCardsData] = useState([]);
  const [clicked, setClicked] = useState({}); // เก็บ state ของทุกการ์ด

  useEffect(() => {
    const fetchData = async () => {
      try {
        const response = await axios.get('http://127.0.0.1:3001/api/getMenus');
        setCardsData(response.data);
      } catch (error) {
        console.error("Error fetching data:", error);
      }
    };
    fetchData();
  }, []);

  // ฟังก์ชัน handle click แบบ dynamic
  const handleCardClick = (id) => {
    setClicked(prev => ({ ...prev, [id]: true }));
    setTimeout(() => {
      setClicked(prev => ({ ...prev, [id]: false }));
    }, 200);
  };

  return (
    <Grid container spacing={2}>
      {cardsData.map((card) => (
        <Grid item xs={12} sm={12} lg={12} key={card.id}>
          <MainCard
            border={false}
            sx={{
              color: 'background.paper',
              bgcolor: card.color || 'primary.main', // สามารถดึงสีจาก API
              height: 'auto',
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              overflow: 'hidden',
              '&:after': {
                content: '""',
                background: `url("${cardBack}") 100% 100% / cover no-repeat`,
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                zIndex: 1,
                opacity: 0.5
              },
              transition: 'transform 0.2s ease',
              transform: clicked[card.id] ? 'scale(1.05)' : 'scale(1)',
              cursor: 'pointer',
            }}
            onClick={() => handleCardClick(card.id)}
          >
            <Box
              sx={{
                position: 'absolute',
                top: '53%',
                left: '84%',
                transform: 'translate(-50%, -50%)',
                zIndex: 2,
                opacity: 0.15
              }}
            >
              <ScanBarcode size={100} />
            </Box>

            <Grid container sx={{ position: 'relative', zIndex: 2 }}>
              <Grid item md={6} sm={6} xs={12}>
                <Stack sx={{ gap: 2, padding: { xs: 2, md: 8 } }}>
                  <Typography variant="h2" sx={{ fontWeight: 'bold' }}>
                    {card.title}
                  </Typography>
                </Stack>
              </Grid>
            </Grid>
          </MainCard>
        </Grid>
      ))}
    </Grid>
  );
}
