import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'
import { NotFoundContent } from '@/components/NotFoundContent'

/** Unmatched URLs outside the route groups get the site chrome as well. */
export default function NotFound() {
  return (
    <>
      <Navbar />
      <main id="main-content">
        <NotFoundContent />
      </main>
      <Footer />
    </>
  )
}
