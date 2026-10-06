(() => {
  document.querySelectorAll('.study').forEach(study => {
    const loader=study.querySelector('.loader'),graphic=study.querySelector('.graphic');
    const range=study.querySelector('input[type=range]'),output=study.querySelector('output');
    const target=loader||graphic;
    range.addEventListener('input',()=>{DSDesign.stop(target);loader?DSDesign.seekLoader(loader,Number(range.value)):DSDesign.seekGraphic(graphic,Number(range.value));output.textContent=Number(range.value).toFixed(2)+'s';if(loader)loader.hidden=false;});
    study.querySelector('.play-study')?.addEventListener('click',()=>DSDesign.play(graphic));
    study.querySelector('.play-loader')?.addEventListener('click',()=>{loader.hidden=false;DSDesign.play(loader,true);});
    study.querySelector('.compact-study')?.addEventListener('click',()=>loader.classList.toggle('compact-loader'));
    study.querySelector('.ready-study')?.addEventListener('click',()=>{DSDesign.stop(loader);loader.hidden=true;});
    if(loader)DSDesign.seekLoader(loader,1.8);
  });
})();
