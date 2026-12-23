import type { TalkerId } from "@/world/workshop/talks";
import type { AreaKey } from "@/world/workshop/net";

export interface TalkText { who: string; lines: string[]; opens?: { project: string } | { card: Extract<AreaKey, "experience" | "contact"> } }

/** What the residents tell. Facts only from the portfolio; a college project is never described as in use by the company. */
export const talks: Record<"en" | "id", Record<TalkerId, TalkText>> = {
  en: {
    tea: {
      who: "Iced tea seller",
      lines: [
        "Iced tea? Let me tell you something while you drink.",
        "Miftahul built a supply chain system for Es Teh Indonesia: stock requests from partners, inventory and distribution.",
        "It was a college project, made with React, Node.js, Express and MongoDB.",
      ],
      opens: { project: "esteh-scm" },
    },
    cleaner: {
      who: "Street cleaner",
      lines: [
        "A clean village needs tidy records too.",
        "Miftahul made an app for waste management institutions: resident data, monthly fees and collection records.",
      ],
      opens: { project: "lps" },
    },
    imam: {
      who: "Man at the mosque",
      lines: [
        "Assalamualaikum, welcome to our village.",
        "There are six lanterns on the lake. Win races, deliver parcels and solve Data Flow to light them.",
      ],
    },
    student: {
      who: "Student",
      lines: [
        "Miftahul graduated in Information Systems from Politeknik Caltex Riau, with a GPA of 3.80.",
        "Afterwards came a time as a laboratory teaching assistant there, mentoring students.",
        "SIPRESMA is Miftahul's work too: a system to manage and record student achievements.",
      ],
      opens: { project: "sipresma" },
    },
    banker: {
      who: "Bank employee",
      lines: [
        "Miftahul was a web developer intern at Bank Riau Kepri Syariah, February to June 2024.",
        "There Miftahul built an attendance system for training participants from scratch, with Laravel and MySQL.",
      ],
      opens: { card: "experience" },
    },
    paddy: {
      who: "Rice farmer",
      lines: [
        "Growing rice goes step by step. So does making an app.",
        "Miftahul starts by understanding the goals and the people who will use it, then designs the data and the flow.",
        "Only then comes building in short steps, testing, and handing over with documentation.",
      ],
    },
    harvester: {
      who: "Palm worker",
      lines: [
        "Miftahul lives here in Riau, like us.",
        "Since October 2026 Miftahul works as a Programmer at Politeknik Caltex Riau.",
      ],
      opens: { card: "experience" },
    },
    guard: {
      who: "Man at the guard post",
      lines: [
        "Good evening! Would you like to get in touch with Miftahul?",
        "Follow this road south, to the Post Tower. It is on your right.",
      ],
      opens: { card: "contact" },
    },
    police: {
      who: "Traffic officer",
      lines: [
        "Good evening! Would you like to see Miftahul's projects?",
        "Cross this bridge, then turn left. Ride safely!",
      ],
    },
  },
  id: {
    tea: {
      who: "Penjual es teh",
      lines: [
        "Es tehnya, Kak! Sambil minum, saya cerita sedikit, ya.",
        "Miftahul pernah membuat sistem rantai pasok untuk Es Teh Indonesia: permintaan stok dari mitra, persediaan, sampai distribusinya.",
        "Itu proyek kuliah. Dibuat dengan React, Node.js, Express, dan MongoDB.",
      ],
      opens: { project: "esteh-scm" },
    },
    cleaner: {
      who: "Petugas kebersihan",
      lines: [
        "Kampung bersih itu butuh catatan yang rapi juga.",
        "Miftahul membuat aplikasi untuk lembaga pengelola sampah: data warga, iuran bulanan, dan catatan pengangkutan.",
      ],
      opens: { project: "lps" },
    },
    imam: {
      who: "Bapak di masjid",
      lines: [
        "Assalamualaikum, selamat datang di kampung kami.",
        "Di danau ada enam lentera. Menangkan balapan, antar paket, dan selesaikan Alur Data untuk menyalakannya.",
      ],
    },
    student: {
      who: "Mahasiswa",
      lines: [
        "Miftahul lulusan Sistem Informasi, Politeknik Caltex Riau, IPK 3,80.",
        "Setelah itu sempat jadi asisten praktikum di sana, membimbing mahasiswa di lab.",
        "SIPRESMA juga buatan Miftahul: sistem untuk mengelola dan mencatat prestasi mahasiswa.",
      ],
      opens: { project: "sipresma" },
    },
    banker: {
      who: "Pegawai bank",
      lines: [
        "Miftahul pernah magang sebagai web developer di Bank Riau Kepri Syariah, Februari sampai Juni 2024.",
        "Di sana Miftahul membangun sistem absensi peserta pelatihan dari nol, dengan Laravel dan MySQL.",
      ],
      opens: { card: "experience" },
    },
    paddy: {
      who: "Petani padi",
      lines: [
        "Menanam padi itu ada urutannya, Kak. Membuat aplikasi juga begitu.",
        "Miftahul mulai dari memahami tujuan dan penggunanya, lalu merancang data dan alurnya.",
        "Setelah itu baru dibangun bertahap, diuji, dan diserahkan lengkap dengan dokumentasinya.",
      ],
    },
    harvester: {
      who: "Pekerja sawit",
      lines: [
        "Miftahul tinggal di Riau juga, sama seperti kami.",
        "Sejak Oktober 2026 Miftahul bekerja sebagai Programmer di Politeknik Caltex Riau.",
      ],
      opens: { card: "experience" },
    },
    guard: {
      who: "Bapak di pos ronda",
      lines: [
        "Selamat sore! Mau menghubungi Miftahul?",
        "Ikuti jalan ini ke selatan sampai Menara Pos. Menaranya ada di sebelah kanan.",
      ],
      opens: { card: "contact" },
    },
    police: {
      who: "Polisi lalu lintas",
      lines: [
        "Selamat sore! Mau melihat proyek-proyek Miftahul?",
        "Lewat jembatan ini, lalu belok kiri. Hati-hati di jalan!",
      ],
    },
  },
};
