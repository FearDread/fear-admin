'use client';
import Slider from 'react-slick';

export default function Gallery({ pictures, name }: { pictures: string[]; name: string }) {
  return (
    <Slider arrows={false} infinite={pictures.length > 1}>
      {pictures.map((src) => <img key={src} src={src} alt={name} />)}
    </Slider>
  );
}
