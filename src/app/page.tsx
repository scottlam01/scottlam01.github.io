import Hero from '../components/hero/hero';
import SiteHeader from '../components/layout/site-header';
import Projects from '../components/projects/projects';

/** The home page, and the only page: the header over the hero, then the projects. */
const Home = () => {
  return (
    <>
      <SiteHeader />
      <main>
        <Hero />
        <Projects />
      </main>
    </>
  );
};

export default Home;
