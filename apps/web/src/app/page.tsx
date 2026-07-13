import Link from "next/link";
import { Upload, Clapperboard, BarChart3 } from "lucide-react";
import Navbar from "@/components/Navbar";

const FEATURES = [
  {
    href: "/upload",
    icon: Upload,
    title: "Upload VOD",
    description:
      "Unggah rekaman siaran langsung dengan S3 Multipart Upload — stabil untuk file besar.",
  },
  {
    href: "/gallery",
    icon: Clapperboard,
    title: "Clip Gallery",
    description:
      "Lihat video klip yang telah diproses secara otomatis.",
  },
  {
    href: "/dashboard",
    icon: BarChart3,
    title: "Dashboard",
    description:
      "Pantau storage, status job pemrosesan, dan kesehatan server EC2 secara real-time.",
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen">
      <div className="bg-glow" />
      <Navbar />

      {/* Hero Section */}
      <section className="max-w-4xl mx-auto px-6 pt-24 pb-16 text-center">
        <h1 className="text-5xl md:text-6xl font-bold mb-4 bg-gradient-to-r from-cyan-400 to-violet-400 bg-clip-text text-transparent">
          PeakCut
        </h1>
        <p className="text-lg text-gray-300 mb-2">
          Asisten Editor Video Otomatis untuk Streamer
        </p>
        <p className="text-sm text-gray-500 max-w-xl mx-auto leading-relaxed">
          Memanfaatkan komputasi cloud untuk mendeteksi momen heboh dari VOD
          panjang, lalu memotongnya secara otomatis jadi klip siap bagi.
        </p>
      </section>

      {/* Feature Cards */}
      <section className="max-w-5xl mx-auto px-6 pb-24">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {FEATURES.map((feature) => {
            const Icon = feature.icon;
            return (
              <Link
                key={feature.href}
                href={feature.href}
                className="glow-border surface rounded-lg p-6 block hover:-translate-y-1"
              >
                <Icon className="w-8 h-8 mb-4 text-cyan-400" strokeWidth={1.5} />
                <h2 className="text-lg font-semibold mb-2 text-cyan-300">
                  {feature.title}
                </h2>
                <p className="text-sm text-gray-400 leading-relaxed">
                  {feature.description}
                </p>
              </Link>
            );
          })}
        </div>
      </section>

      <footer className="text-center text-xs text-gray-600 pb-8">
        PeakCut — Asisten Editor Video Otomatis
      </footer>
    </div>
  );
}