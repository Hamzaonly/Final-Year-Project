
import { UserCircle, ShieldAlert, Users, TrendingUp, Heart, Cpu } from 'lucide-react';
import type { Persona } from '@/src/types';

export const INTERVIEWER_PERSONAS: Persona[] = [
  {
    id: 'friendly_recruiter',
    name: 'Friendly Recruiter',
    description: 'Encouraging & Warm',
    longDescription: 'Focuses on culture fit and general experience. Provides supportive feedback to help you feel at ease.',
    icon: UserCircle,
    color: 'emerald',
    tone: 'Warm'
  },
  {
    id: 'strict_tech_lead',
    name: 'Strict Technical Lead',
    description: 'No-nonsense & Deep',
    longDescription: 'Probes deep into technical details. Looks for precision, edge cases, and architectural understanding.',
    icon: ShieldAlert,
    color: 'red',
    tone: 'Assertive'
  },
  {
    id: 'hr_specialist',
    name: 'HR Specialist',
    description: 'Behavioral & Professional',
    longDescription: 'Focuses on soft skills, conflict resolution, and behavioral patterns using the STAR method.',
    icon: Users,
    color: 'teal',
    tone: 'Formal'
  },
  {
    id: 'executive_cfo',
    name: 'CFO / Executive',
    description: 'Business & Value Oriented',
    longDescription: 'High-level perspectives. Values efficiency, business impact, and the ROI of your technical decisions.',
    icon: TrendingUp,
    color: 'amber',
    tone: 'Neutral'
  },
  {
    id: 'empathetic_female_coach',
    name: 'Empathetic Coach',
    description: 'Kind & Supportive',
    longDescription: 'A gentle approach designed to build confidence. Helps you reframe answers and manage interview anxiety.',
    icon: Heart,
    color: 'pink',
    tone: 'Warm'
  },
  {
    id: 'pragmatic_lead',
    name: 'Pragmatic Lead',
    description: 'Detail-oriented & Logical',
    longDescription: 'Values clean code and logical thinking. Interested in how you solve problems under real-world constraints.',
    icon: Cpu,
    color: 'blue',
    tone: 'Assertive'
  }
];
