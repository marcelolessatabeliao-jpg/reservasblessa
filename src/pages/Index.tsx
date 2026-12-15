import { useState } from 'react';
import { Navbar } from '@/components/Navbar';
import { HeroSection } from '@/components/HeroSection';
import { AboutSection } from '@/components/AboutSection';
import { DayUsePricing, DayUseRules } from '@/components/DayUseInfoSection';
import { PricingComparisonSection } from '@/components/PricingComparisonSection';
import { SpecialPlansSection } from '@/components/SpecialPlansSection';
import { SpecialPlansCards } from '@/components/SpecialPlansCards';
import { ChalesFundadoresSection } from '@/components/ChalesFundadoresSection';
import { ServicesSection } from '@/components/ServicesSection';
import { TestimonialsSection } from '@/components/TestimonialsSection';
import { BookingSection } from '@/components/BookingSection';
import { FAQSection } from '@/components/FAQSection';
import { ContactSection } from '@/components/ContactSection';
import { LocationSection } from '@/components/LocationSection';
import { Footer } from '@/components/Footer';

const Index = () => {
  const [isBookingActive, setIsBookingActive] = useState(false);

  return (
    <div className="relative min-h-screen w-full max-w-full overflow-x-clip bg-gradient-to-br from-emerald-100/80 via-emerald-50 to-teal-100/80 md:bg-fixed">
      <Navbar />
      <HeroSection />
      <BookingSection onBookingActiveChange={setIsBookingActive} />
      {!isBookingActive && (
        <>
          <SpecialPlansSection />
          <PricingComparisonSection />
          <ChalesFundadoresSection />
          <AboutSection />
          <DayUsePricing />
          <DayUseRules />
          <SpecialPlansCards />
          <ServicesSection />
          <TestimonialsSection />
          <FAQSection />
          <ContactSection />
          <LocationSection />
        </>
      )}
      <Footer />
    </div>
  );
};

export default Index;
