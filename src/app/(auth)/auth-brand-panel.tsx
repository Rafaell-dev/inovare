"use client";

import { motion } from "framer-motion";
import {
  CalendarCheck2,
  Scale,
  FileText,
  Mail,
  Phone,
  MapPin,
  Globe,
} from "lucide-react";
import { INOVARE_BRAND } from "@/types/domain";

const HIGHLIGHTS = [
  {
    icon: CalendarCheck2,
    title: "Escalas 44h → 42h → 40h",
    description:
      "Planeje turnos mensais com alertas automáticos da transição EC 141/2026.",
  },
  {
    icon: Scale,
    title: "Conformidade MTE 2.141/2026",
    description:
      "Regras para mulheres (CLT 386), comércio, interjornada 11h/35h e 12×36.",
  },
  {
    icon: FileText,
    title: "Documentos prontos em DOCX",
    description:
      "Aditivos, acordos de compensação, comunicados e termos de ciência timbrados.",
  },
];

export function AuthBrandPanel() {
  return (
    <aside className="relative hidden lg:flex lg:w-[50%] xl:w-[46%] flex-col justify-between overflow-hidden inovare-gradient p-10 xl:p-14 text-white">
      {/* Elementos geométricos sutis */}
      <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-[#E4770C]/15 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-32 -left-24 h-96 w-96 rounded-full bg-white/5 blur-3xl" />
      <div className="pointer-events-none absolute right-10 top-1/3 h-40 w-40 rounded-3xl border border-white/10 rotate-12" />

      <div className="relative z-10 space-y-8">
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          className="space-y-2"
        >
          <img
            src="/images/logo-inovare-light.svg"
            alt={INOVARE_BRAND.name}
            className="h-11 w-auto"
          />
          <p className="text-xs font-medium tracking-widest uppercase text-white/70">
            Contabilidade e Consultoria
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="space-y-4 pt-4"
        >
          <span className="inline-flex items-center gap-2 rounded-full border border-[#E4770C]/50 bg-[#E4770C]/15 px-3.5 py-1 text-xs font-semibold tracking-wide text-[#FFB570]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#FE7001]" />
            Adequação EC 141/2026 · Nova Jornada
          </span>
          <h1 className="font-heading text-3xl xl:text-4xl font-extrabold leading-tight tracking-tight text-white">
            Sua equipe pronta para a{" "}
            <span className="text-[#FE7001]">Nova Jornada</span> trabalhista
          </h1>
          <p className="text-sm xl:text-base leading-relaxed text-white/80 max-w-lg">
            Plataforma exclusiva da {INOVARE_BRAND.shortName} para planejar
            escalas, simular custos, validar regras legais e gerar toda a
            documentação de transição com segurança jurídica.
          </p>
        </motion.div>

        <div className="space-y-3 pt-2">
          {HIGHLIGHTS.map((item, idx) => {
            const Icon = item.icon;
            return (
              <motion.div
                key={item.title}
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.4, delay: 0.2 + idx * 0.08 }}
                className="flex items-start gap-3.5 rounded-xl border border-white/10 bg-white/[0.06] p-3.5 backdrop-blur-sm"
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#E4770C]/20 text-[#FE7001]">
                  <Icon className="h-4.5 w-4.5" />
                </div>
                <div>
                  <p className="font-heading text-sm font-bold text-white">
                    {item.title}
                  </p>
                  <p className="text-xs leading-relaxed text-white/75">
                    {item.description}
                  </p>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>

      {/* Rodapé institucional Inovare */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.5, delay: 0.45 }}
        className="relative z-10 mt-8 border-t border-white/15 pt-5 text-xs text-white/75 space-y-1.5"
      >
        <p className="font-semibold text-white/95">{INOVARE_BRAND.name}</p>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="inline-flex items-center gap-1.5">
            <Phone className="h-3.5 w-3.5 text-[#FE7001]" />
            {INOVARE_BRAND.phones}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Mail className="h-3.5 w-3.5 text-[#FE7001]" />
            {INOVARE_BRAND.email}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 text-[#FE7001]" />
            {INOVARE_BRAND.address}
          </span>
        </div>
        <div className="flex items-center justify-between pt-1 text-[11px] text-white/60">
          <span className="inline-flex items-center gap-1">
            <Globe className="h-3 w-3 text-[#FE7001]" />
            {INOVARE_BRAND.website}
          </span>
          <span>CNPJ {INOVARE_BRAND.cnpj}</span>
        </div>
      </motion.div>
    </aside>
  );
}
