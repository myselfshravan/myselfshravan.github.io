'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion, useInView } from 'framer-motion';
import {
  Mail,
  Phone,
  Send,
  MessageCircle,
  Linkedin,
  Instagram,
  Facebook,
  Twitter,
  Youtube,
  Rss,
  Copy,
  Check,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { trackExternalLink } from '@/lib/click-tracker';
import portfolioData from '@/lib/portfolio-data.json';
import posthog from 'posthog-js';
import { useSectionTracker } from '@/hooks/use-section-tracker';
import { gsap } from 'gsap';

const socialIcons = {
  linkedin: Linkedin,
  instagram: Instagram,
  facebook: Facebook,
  twitter: Twitter,
  youtube: Youtube,
  blog: Rss,
};
type SocialKey = keyof typeof portfolioData.social;
const order: SocialKey[] = ['linkedin', 'instagram', 'facebook', 'twitter', 'youtube', 'blog'];

export function Contact() {
  const sectionRef = useRef<HTMLElement>(null);
  const trackRef = useSectionTracker('contact');
  const cardsRef = useRef<HTMLDivElement>(null);
  const isInView = useInView(sectionRef, { once: true, margin: '-100px' });
  const [emailCopied, setEmailCopied] = useState(false);
  const emailRef = useRef<HTMLSpanElement>(null);

  const collaborationMailto = `mailto:${portfolioData.personal.email}?subject=${encodeURIComponent('Project Collaboration')}`;
  const whatsappUrl = `https://wa.me/${portfolioData.personal.phone.replace(/\D/g, '')}`;

  // A mailto: link does nothing for visitors without a mail client, so the CTA
  // also shows the address with a copy button.
  const handleCopyEmail = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(portfolioData.personal.email);
      setEmailCopied(true);
      posthog.capture('contact_email_copied', { placement: 'cta' });
      window.setTimeout(() => setEmailCopied(false), 2000);
    } catch {
      // Clipboard unavailable (e.g. insecure context); select the address so
      // the visitor can copy it by hand.
      const el = emailRef.current;
      const selection = window.getSelection();
      if (el && selection) {
        const range = document.createRange();
        range.selectNodeContents(el);
        selection.removeAllRanges();
        selection.addRange(range);
      }
    }
  }, []);

  useEffect(() => {
    if (typeof window !== 'undefined' && cardsRef.current) {
      const contactCards = cardsRef.current.querySelectorAll('.contact-card');

      gsap.fromTo(
        contactCards,
        { y: 50, opacity: 0, rotationY: 15 },
        {
          y: 0,
          opacity: 1,
          rotationY: 0,
          duration: 0.8,
          stagger: 0.2,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: cardsRef.current,
            start: 'top 80%',
          },
        },
      );
    }
  }, []);

  const contactMethods = [
    {
      icon: Mail,
      title: 'Email',
      value: portfolioData.personal.email,
      href: `mailto:${portfolioData.personal.email}`,
      description: 'Send me an email',
      gradient: 'from-blue-500/10 to-blue-600/10',
      iconColor: 'text-blue-500',
    },
    {
      icon: Phone,
      title: 'Phone',
      value: portfolioData.personal.phone,
      href: `tel:${portfolioData.personal.phone.replace(/\s/g, '')}`,
      description: 'Give me a call',
      gradient: 'from-green-500/10 to-green-600/10',
      iconColor: 'text-green-500',
    },
    {
      icon: MessageCircle,
      title: 'WhatsApp',
      value: "Let's Chat",
      href: whatsappUrl,
      description: 'Message on WhatsApp',
      gradient: 'from-emerald-500/10 to-emerald-600/10',
      iconColor: 'text-emerald-500',
    },
  ];

  return (
    <section
      id="contact"
      ref={(el) => {
        (sectionRef as React.MutableRefObject<HTMLElement | null>).current = el;
        (trackRef as React.MutableRefObject<HTMLElement | null>).current = el;
      }}
      className="py-20 bg-gradient-to-b from-background to-muted/20"
    >
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          className="text-center mb-16"
          initial={{ opacity: 0, y: 30 }}
          animate={isInView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.6 }}
        >
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold mb-4">
            Get In{' '}
            <span className="bg-gradient-to-r from-primary to-primary/60 bg-clip-text text-transparent">
              Touch
            </span>
          </h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            Ready to collaborate? Let&apos;s discuss your next project or just have a friendly chat
            about technology.
          </p>
        </motion.div>

        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-2 gap-8 lg:gap-12 items-start">
            {/* Contact Information */}
            <motion.div
              className="space-y-8"
              initial={{ opacity: 0, x: -30 }}
              animate={isInView ? { opacity: 1, x: 0 } : {}}
              transition={{ duration: 0.6, delay: 0.2 }}
            >
              <div>
                <h3 className="text-2xl font-bold mb-6">Let&apos;s Connect</h3>
                <p className="text-muted-foreground leading-relaxed mb-8">
                  I&apos;m always excited to work on new projects and collaborate with passionate
                  individuals. Whether you have a project in mind, want to discuss opportunities, or
                  just want to say hello, I&apos;d love to hear from you!
                </p>
              </div>

              {/* Contact Methods */}
              <div ref={cardsRef} className="space-y-3 sm:space-y-4">
                {contactMethods.map((method) => {
                  const Icon = method.icon;
                  return (
                    <motion.div
                      key={method.title}
                      className="contact-card"
                      whileHover={{ scale: 1.02, x: 5 }}
                      transition={{ duration: 0.3 }}
                    >
                      <Card
                        className={`bg-gradient-to-r ${method.gradient} border-muted/20 hover:shadow-lg hover:shadow-primary/10 transition-all duration-300 cursor-pointer hover:border-primary/30 w-full`}
                      >
                        <CardContent className="p-4 sm:p-5">
                          <div className="flex items-center space-x-3 sm:space-x-4">
                            <div className="p-2 sm:p-3 bg-background/50 rounded-lg flex-shrink-0">
                              <Icon className={`h-5 w-5 sm:h-6 sm:w-6 ${method.iconColor}`} />
                            </div>
                            <div className="flex-1 min-w-0">
                              <h4 className="font-semibold text-foreground truncate">
                                {method.title}
                              </h4>
                              <p className="text-xs sm:text-sm text-muted-foreground mb-1 truncate">
                                {method.description}
                              </p>
                              <a
                                href={method.href}
                                onClick={() =>
                                  posthog.capture('contact_method_clicked', {
                                    method: method.title,
                                    placement: 'link',
                                  })
                                }
                                className="text-primary hover:underline font-medium text-sm sm:text-base truncate block"
                                target={method.href.startsWith('http') ? '_blank' : undefined}
                                rel={
                                  method.href.startsWith('http') ? 'noopener noreferrer' : undefined
                                }
                              >
                                {method.value}
                              </a>
                            </div>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => {
                                if (method.href.startsWith('http')) {
                                  trackExternalLink(method.href, `Contact: ${method.title}`);
                                }
                                posthog.capture('contact_method_clicked', { method: method.title, placement: 'button' });
                                window.open(
                                  method.href,
                                  method.href.startsWith('http') ? '_blank' : '_self',
                                );
                              }}
                              aria-label={`Open ${method.title}`}
                              className="opacity-0 group-hover:opacity-100 transition-opacity hidden sm:flex flex-shrink-0"
                            >
                              <Send className="h-4 w-4" />
                            </Button>
                          </div>
                        </CardContent>
                      </Card>
                    </motion.div>
                  );
                })}
              </div>
            </motion.div>

            {/* Social Media & Additional Info */}
            <motion.div
              className="space-y-8"
              initial={{ opacity: 0, x: 30 }}
              animate={isInView ? { opacity: 1, x: 0 } : {}}
              transition={{ duration: 0.6, delay: 0.4 }}
            >
              {/* Social Media */}
              <Card className="p-2 bg-card/50 backdrop-blur-sm border border-green-500/20">
                <CardHeader className="py-3">
                  <CardTitle className="flex items-center space-x-2">
                    <div className="p-2 bg-primary/10 rounded-lg">
                      <MessageCircle className="h-5 w-5 text-primary" />
                    </div>
                    <span>Follow Me</span>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-muted-foreground mb-6">
                    Connect with me on social media for updates, insights, and behind-the-scenes
                    content.
                  </p>

                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-4">
                    {order.map((platform) => {
                      const url = portfolioData.social[platform];
                      if (!url) return null;
                      const Icon =
                        socialIcons[platform as keyof typeof socialIcons] || MessageCircle;
                      return (
                        <motion.div
                          key={platform}
                          onClick={() => {
                            trackExternalLink(url, `Social: ${platform.charAt(0).toUpperCase() + platform.slice(1)}`);
                            posthog.capture('social_link_clicked', { platform });
                            window.open(url, '_blank');
                          }}
                          className="flex flex-col items-center p-4 bg-muted/20 hover:bg-primary/10 rounded-lg text-center transition-all duration-300 group cursor-pointer"
                          whileHover={{ scale: 1.05, y: -2 }}
                          whileTap={{ scale: 0.95 }}
                        >
                          <Icon className="h-6 w-6 text-muted-foreground group-hover:text-primary transition-colors mb-2" />
                          <span className="text-xs font-medium capitalize">{platform}</span>
                        </motion.div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>

              {/* Availability Status */}
              <Card className="p-6 bg-gradient-to-r from-green-500/5 via-emerald-500/5 to-green-500/5 border-green-500/20">
                <CardContent className="p-0">
                  <div className="flex items-center space-x-3 mb-4">
                    <div className="relative">
                      <div className="w-4 h-4 bg-green-500 rounded-full animate-pulse" />
                      <div className="absolute inset-0 w-4 h-4 bg-green-500 rounded-full animate-ping opacity-20" />
                    </div>
                    <h4 className="text-lg font-semibold">Available for Work</h4>
                  </div>
                  <p className="text-muted-foreground text-sm leading-relaxed">
                    I&apos;m currently open to new opportunities and exciting projects. Let&apos;s
                    create something amazing together!
                  </p>
                </CardContent>
              </Card>

              {/* Fun Fact */}
              <Card className="p-6 bg-gradient-to-r from-primary/5 via-secondary/5 to-primary/5 border-primary/20">
                <CardContent className="p-0">
                  <div className="flex items-center space-x-3 mb-4">
                    <div className="text-2xl">⚡</div>
                    <h4 className="text-lg font-semibold">Quick Response</h4>
                  </div>
                  <p className="text-muted-foreground text-sm leading-relaxed">
                    I check my emails sometimes. For urgent matters, WhatsApp is the fastest way to
                    reach me!
                  </p>
                </CardContent>
              </Card>
            </motion.div>
          </div>
        </div>

        {/* Call to Action */}
        <motion.div
          className="text-center mt-16"
          initial={{ opacity: 0, y: 20 }}
          animate={isInView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.6, delay: 0.6 }}
        >
          <Card className="max-w-2xl mx-auto p-8 bg-gradient-to-r from-primary/5 via-secondary/5 to-primary/5 border-primary/20">
            <CardContent className="p-0 text-center">
              <h3 className="text-xl font-bold mb-4">Ready to Start a Project?</h3>
              <p className="text-muted-foreground mb-6">
                Let&apos;s discuss how we can bring your ideas to life with cutting-edge technology
                and creative solutions.
              </p>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                <Button
                  asChild
                  size="lg"
                  className="bg-gradient-to-r from-primary to-primary/80 hover:from-primary/90 hover:to-primary/70 text-primary-foreground font-semibold px-8 py-3 rounded-lg shadow-lg hover:shadow-xl transition-all duration-300 transform hover:scale-105"
                >
                  <a
                    href={collaborationMailto}
                    onClick={() => {
                      trackExternalLink(collaborationMailto, 'Email: Project Collaboration');
                      posthog.capture('start_conversation_clicked', { channel: 'email' });
                    }}
                  >
                    <Send className="mr-2 h-5 w-5" />
                    Start a Conversation
                  </a>
                </Button>
                <Button asChild size="lg" variant="outline" className="border-primary/20">
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => {
                      trackExternalLink(whatsappUrl, 'WhatsApp: Project Collaboration');
                      posthog.capture('start_conversation_clicked', { channel: 'whatsapp' });
                    }}
                  >
                    <MessageCircle className="mr-2 h-5 w-5" />
                    WhatsApp
                  </a>
                </Button>
              </div>
              <div className="mt-4 flex items-center justify-center gap-2 text-sm text-muted-foreground">
                <span ref={emailRef} className="font-mono select-all">
                  {portfolioData.personal.email}
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleCopyEmail}
                  className="p-1 h-auto"
                  aria-label="Copy email address"
                >
                  {emailCopied ? (
                    <Check className="h-4 w-4 text-primary" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </section>
  );
}
