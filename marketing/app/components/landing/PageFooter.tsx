export function PageFooter() {
  return (
    <footer className="pb-8 px-8">
      <div className="max-w-6xl mx-auto pt-8 border-t border-stone-300/70 flex justify-between items-center">
        <div className="text-stone-500 font-light">&copy; {new Date().getFullYear()} Dupe, Inc.</div>
        <div className="flex gap-6">
          {/* <a href="#" className="text-stone-500 hover:text-stone-800">Home</a>
          <a href="#" className="text-stone-500 hover:text-stone-800">Pricing</a>
          <a href="#" className="text-stone-500 hover:text-stone-800">Contact</a> */}
        </div>
      </div>
    </footer>
  )
}
