import { motion } from 'framer-motion'

const stats = [
  { value: '10K+', label: 'Active job seekers' },
  { value: '2K+', label: 'Employers hiring' },
  { value: '500+', label: 'Jobs posted daily' },
]

const features = [
  {
    icon: '🎯',
    title: 'Smart job matching',
    desc: 'Find roles near you that match your skills and salary expectations.',
  },
  {
    icon: '⚡',
    title: 'Quick OTP sign-in',
    desc: 'No passwords — verify with your phone and start in seconds.',
  },
  {
    icon: '📍',
    title: 'Location-based search',
    desc: 'Set multiple job search areas and discover opportunities nearby.',
  },
  {
    icon: '✅',
    title: 'Verified profiles',
    desc: 'Phone, email, and KYC verification for trusted hiring.',
  },
]

const floatingCards = [
  { title: 'Software Developer', company: 'TechCorp · Jaipur', tag: '₹6–8 LPA', delay: 0 },
  { title: 'Sales Executive', company: 'RetailHub · Delhi', tag: '₹3–4 LPA', delay: 0.15 },
  { title: 'Warehouse Staff', company: 'LogiFast · Mumbai', tag: '₹18K/mo', delay: 0.3 },
]

export function AuthMarketingPanel() {
  return (
    <div className="hidden lg:flex lg:w-[52%] xl:w-[55%] relative overflow-hidden bg-[#37352f] text-white flex-col justify-between p-10 xl:p-14">
      {/* Background pattern */}
      <div
        className="absolute inset-0 opacity-[0.07]"
        style={{
          backgroundImage: 'radial-gradient(circle at 1px 1px, white 1px, transparent 0)',
          backgroundSize: '24px 24px',
        }}
      />

      {/* Animated gradient orbs */}
      <motion.div
        className="absolute -top-24 -left-24 w-72 h-72 rounded-full bg-[#2383e2]/30 blur-3xl"
        animate={{ scale: [1, 1.15, 1], opacity: [0.3, 0.5, 0.3] }}
        transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
      />
      <motion.div
        className="absolute bottom-20 right-10 w-96 h-96 rounded-full bg-emerald-500/20 blur-3xl"
        animate={{ scale: [1.1, 1, 1.1], opacity: [0.2, 0.4, 0.2] }}
        transition={{ duration: 10, repeat: Infinity, ease: 'easeInOut' }}
      />

      <div className="relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <p className="text-sm font-medium text-white/60 tracking-wide uppercase mb-3">Worknrby</p>
          <h2 className="text-3xl xl:text-4xl font-semibold leading-tight mb-4">
            Find work.<br />
            Hire talent.<br />
            <span className="text-white/70">All in one place.</span>
          </h2>
          <p className="text-white/60 text-base max-w-md leading-relaxed">
            India&apos;s job platform for blue-collar and white-collar roles — built for speed, trust, and local hiring.
          </p>
        </motion.div>

        <motion.div
          className="flex gap-8 mt-10"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.3, duration: 0.5 }}
        >
          {stats.map((stat, i) => (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4 + i * 0.1 }}
            >
              <p className="text-2xl font-semibold">{stat.value}</p>
              <p className="text-xs text-white/50 mt-0.5">{stat.label}</p>
            </motion.div>
          ))}
        </motion.div>
      </div>

      {/* Floating job cards */}
      <div className="relative z-10 space-y-3 my-8">
        {floatingCards.map((card) => (
          <motion.div
            key={card.title}
            className="bg-white/10 backdrop-blur-sm border border-white/10 rounded-lg px-4 py-3 max-w-sm"
            initial={{ opacity: 0, x: -24 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.5 + card.delay, duration: 0.4 }}
            whileHover={{ scale: 1.02, backgroundColor: 'rgba(255,255,255,0.14)' }}
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="font-medium text-sm">{card.title}</p>
                <p className="text-xs text-white/50 mt-0.5">{card.company}</p>
              </div>
              <span className="text-xs font-medium bg-emerald-500/20 text-emerald-200 px-2 py-1 rounded-md shrink-0">
                {card.tag}
              </span>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Feature list */}
      <motion.div
        className="relative z-10 grid grid-cols-2 gap-4"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.7, duration: 0.5 }}
      >
        {features.map((f, i) => (
          <motion.div
            key={f.title}
            className="flex gap-3"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.8 + i * 0.08 }}
          >
            <span className="text-lg shrink-0">{f.icon}</span>
            <div>
              <p className="text-sm font-medium">{f.title}</p>
              <p className="text-xs text-white/50 mt-0.5 leading-relaxed">{f.desc}</p>
            </div>
          </motion.div>
        ))}
      </motion.div>
    </div>
  )
}
