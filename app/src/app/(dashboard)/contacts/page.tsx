"use client";

import { MotionConfig, motion } from "framer-motion";
import { pageEnter } from "@/lib/motion";
import { CONTACTS } from "@/lib/contactSections";
import { IconChip } from "@/components/ui/IconChip";
import { SectionView } from "@/components/banking/SectionView";

export default function ContactsPage() {
  return (
    <MotionConfig reducedMotion="user">
      <motion.div {...pageEnter} className="flex min-h-screen flex-col gap-6 bg-surface-muted p-5 sm:p-8">
        <div className="flex items-center gap-3">
          <IconChip icon="family" tint="peach" />
          <div>
            <h1 className="text-3xl font-bold">Contacts & Network</h1>
            <p className="max-w-xl text-sm text-gray-500">Family, friends and the people you rely on: how to reach them, birthdays and anniversaries, and when you were last in touch.</p>
          </div>
        </div>
        <SectionView cfg={CONTACTS} apiBase="/api" docs={null} />
      </motion.div>
    </MotionConfig>
  );
}
