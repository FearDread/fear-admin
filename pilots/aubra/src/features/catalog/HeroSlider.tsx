'use client';
import Link from 'next/link';
import Slider from 'react-slick';

const slides = [
  { img: '33', title: 'handmade' },
  { img: '32', title: 'home crafts' },
];

export default function HeroSlider() {
  return (
    <section className="p-0 akk-bleed full-slider">
      <Slider className="slide-1 home-slider" dots={false}>
        {slides.map((s) => (
          <div key={s.img}>
            <div className="home full-height p-left akk-slide" style={{ backgroundImage: `url(/spices/images/slider/${s.img}.jpg)` }}>
              <div className="container">
                <div className="slider-contain text-white"><div>
                  <h3>welcome to Aubras Craft Korner</h3>
                  <h1 className="slide-two">{s.title}</h1>
                  <Link href="/collection" className="btn btn-theme br-0">shop now</Link>
                </div></div>
              </div>
            </div>
          </div>
        ))}
      </Slider>
    </section>
  );
}
